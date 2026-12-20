import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { store } from './store.ts';
import type { UserRole, PublicUser, UserRecord } from './types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;

// In-memory revoked token registry (jti -> exp) cleared periodically
const revokedTokens = new Map<string, number>();

// In-memory sliding-window rate limiter buckets (key -> timestamps[])
const rateBuckets = new Map<string, number[]>();

const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
  for (const [key, times] of rateBuckets.entries()) {
    const active = times.filter((t) => now - t < 15 * 60 * 1000);
    if (active.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, active);
  }
}, 5 * 60 * 1000);
cleanupInterval.unref?.();

function getSigningKey(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface SessionPayload {
  jti: string;
  sub: string;
  email: string;
  role: UserRole;
  fullName: string;
  organizationName?: string;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(user: {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  organizationName?: string;
}): string {
  const payload: SessionPayload = {
    jti: crypto.randomBytes(16).toString('hex'),
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    organizationName: user.organizationName,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  if (!safeEqualString(signature, expectedSig)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (!parsed.jti || !parsed.sub || !parsed.role || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string | null): void {
  if (!token) return;
  const payload = verifySessionToken(token);
  if (payload?.jti) {
    revokedTokens.set(payload.jti, payload.exp);
  }
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _removed, ...rest } = user;
  return rest;
}

export interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

export function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  return null;
}

export function authRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const emailKey = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : '';
    const key = `${req.path}:${ip}:${emailKey}`;
    const existing = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (existing.length >= maxRequests) {
      const oldest = existing[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec} seconds before trying again.`,
      });
      return;
    }
    existing.push(now);
    rateBuckets.set(key, existing);
    next();
  };
}

/**
 * Verifies bearer token signature, expiration, revocation status, AND checks
 * the live user record so suspended or removed accounts lose access immediately.
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const liveUser = store.getSnapshot().users.find((u) => u.id === payload.sub);
  if (!liveUser) {
    res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    return;
  }
  if (liveUser.suspended) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }
  if (liveUser.role !== payload.role) {
    res.status(401).json({ error: 'Account permissions changed. Please sign in again.' });
    return;
  }

  req.user = payload;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. This action requires role: ${roles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}
