import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import {
  allocationCreateSchema,
  adminSetupSchema,
  complaintCreateSchema,
  donationCreateSchema,
  donationUpdateSchema,
  loginSchema,
  registerSchema,
  requestCreateSchema,
  type AllocationRecord,
  type DeliveryRecord,
  type DonationRecord,
  type RecipientRequestRecord,
  type UserRecord,
} from './types.ts';
import {
  authRateLimiter,
  extractToken,
  hashPassword,
  requireAuth,
  requireRole,
  revokeSessionToken,
  safeEqualString,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  calculateHaversineKm,
  computeSafetyStatus,
  estimateMeals,
  evaluateMatch,
  rankMatchesForDonation,
  rankMatchesForRequest,
} from './matchingEngine.ts';
import { buildInitialDemoState, genId, store } from './store.ts';
import { awsAdapters } from './awsAdapters.ts';
import { getAwsServicesStatus } from './awsConfig.ts';
import { runFoodSafetyScan } from './foodSafety.ts';

const UPLOADS_DIR = path.resolve(process.env.AAKSHAYAA_DATA_DIR || './data', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function isSafeImageUrl(url?: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/') || url.startsWith('/api/uploads/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getIdParam(req: Request, key = 'id'): string {
  const val = req.params[key];
  return Array.isArray(val) ? val[0] : String(val ?? '');
}

function parseZodError(err: { issues?: ReadonlyArray<{ message: string }> }): string {
  if (!err.issues?.length) return 'Invalid request input.';
  return err.issues.map((i) => i.message).join(' ');
}

function demoModeEnabled(): boolean {
  return process.env.AAKSHAYAA_ENABLE_DEMO !== 'false';
}

export function createApiRouter() {
  const router = express.Router();

  // ---------------------------------------------------------------------------
  // Public Health, AWS Status & Impact Analytics
  // ---------------------------------------------------------------------------
  router.get('/aws/status', (_req: Request, res: Response) => {
    res.json(getAwsServicesStatus());
  });

  router.get('/impact', (_req: Request, res: Response) => {
    const db = store.getSnapshot();
    const verifiedDeliveries = db.deliveries.filter((d) => d.status === 'CONFIRMED');
    const volunteerDelivered = db.deliveries.filter((d) => d.status === 'DELIVERED' || d.status === 'CONFIRMED');

    const totalMealsRegistered = db.donations.reduce((sum, d) => sum + d.estimatedMeals, 0);
    const verifiedMealsDelivered = verifiedDeliveries.reduce((sum, d) => sum + d.estimatedMeals, 0);
    const estimatedMealsInTransitOrDelivered = volunteerDelivered.reduce((sum, d) => sum + d.estimatedMeals, 0);
    const activeDonors = db.users.filter((u) => u.role === 'DONOR' && !u.suspended).length;
    const participatingOrganizations = db.users.filter((u) => u.role === 'RECIPIENT' && !u.suspended).length;
    const activeVolunteers = db.users.filter((u) => u.role === 'VOLUNTEER' && !u.suspended).length;
    const successfulDonations = db.donations.filter((d) => d.status === 'COMPLETED').length;
    const expiredDonations = db.donations.filter((d) => d.status === 'EXPIRED').length;
    const availableDonations = db.donations.filter(
      (d) => (d.status === 'AVAILABLE' || d.status === 'PARTIALLY_ALLOCATED') && d.remainingQuantity > 0
    ).length;

    const categoryMap = new Map<string, { category: string; registeredMeals: number; deliveredMeals: number; donations: number }>();
    for (const d of db.donations) {
      const entry = categoryMap.get(d.category) || {
        category: d.category,
        registeredMeals: 0,
        deliveredMeals: 0,
        donations: 0,
      };
      entry.registeredMeals += d.estimatedMeals;
      entry.donations += 1;
      categoryMap.set(d.category, entry);
    }
    for (const del of verifiedDeliveries) {
      const entry = categoryMap.get(del.category) || {
        category: del.category,
        registeredMeals: 0,
        deliveredMeals: 0,
        donations: 0,
      };
      entry.deliveredMeals += del.estimatedMeals;
      categoryMap.set(del.category, entry);
    }

    const dailyBuckets = new Map<string, { day: string; registeredMeals: number; verifiedMeals: number }>();
    for (let i = 4; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyBuckets.set(key, { day: label, registeredMeals: 0, verifiedMeals: 0 });
    }
    for (const d of db.donations) {
      const key = d.createdAt.slice(0, 10);
      const bucket = dailyBuckets.get(key);
      if (bucket) bucket.registeredMeals += d.estimatedMeals;
    }
    for (const del of verifiedDeliveries) {
      const key = (del.recipientConfirmedAt || del.updatedAt).slice(0, 10);
      const bucket = dailyBuckets.get(key);
      if (bucket) bucket.verifiedMeals += del.estimatedMeals;
    }

    const containsDemoData =
      db.donations.some((d) => d.isDemoData) ||
      db.users.some((u) => u.isDemoData) ||
      db.deliveries.some((d) => d.isDemoData);

    res.json({
      totalMealsRegistered,
      verifiedMealsDelivered,
      estimatedMealsInTransitOrDelivered,
      successfulDonations,
      availableDonations,
      expiredDonations,
      activeDonors,
      participatingOrganizations,
      activeVolunteers,
      completedDeliveries: verifiedDeliveries.length,
      categoryBreakdown: Array.from(categoryMap.values()).sort((a, b) => b.registeredMeals - a.registeredMeals),
      trendSeries: Array.from(dailyBuckets.values()),
      containsDemoData,
      lastSafetyScanAt: db.adminConfig.lastSafetyScanAt || null,
    });
  });

  // ---------------------------------------------------------------------------
  // Authentication & Role Management
  // ---------------------------------------------------------------------------
  router.get('/auth/admin-status', (_req: Request, res: Response) => {
    const db = store.getSnapshot();
    const envConfigured = Boolean(process.env.AAKSHAYAA_ADMIN_PASSCODE?.trim());
    const claimed = Boolean(db.adminConfig.adminPasswordHash);
    res.json({
      configured: envConfigured || claimed,
      source: envConfigured ? 'env' : claimed ? 'claimed' : 'unclaimed',
      adminEmailHint: envConfigured ? 'admin@aakshayaa.org' : db.adminConfig.adminEmail || null,
      demoModeEnabled: demoModeEnabled(),
    });
  });

  router.post('/auth/admin-setup', authRateLimiter(10, 10 * 60 * 1000), async (req: Request, res: Response) => {
    if (process.env.AAKSHAYAA_ADMIN_PASSCODE?.trim()) {
      res.status(409).json({
        error: 'Administrator passcode is already managed via server environment configuration.',
      });
      return;
    }
    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const outcome = await store.mutate((draft) => {
      if (draft.adminConfig.adminPasswordHash) {
        return { conflict: true as const };
      }
      const now = new Date().toISOString();
      draft.adminConfig = {
        ...draft.adminConfig,
        adminEmail: email,
        adminPasswordHash: passwordHash,
        claimedAt: now,
      };
      let adminUser = draft.users.find((u) => u.role === 'ADMIN');
      if (!adminUser) {
        adminUser = {
          id: genId('usr_admin'),
          email,
          passwordHash,
          role: 'ADMIN',
          fullName: 'Platform Administrator',
          organizationName: 'AAKSHAYAA Operations',
          phone: 'Internal',
          address: 'AAKSHAYAA Control Centre',
          verified: true,
          suspended: false,
          isDemoData: false,
          createdAt: now,
          updatedAt: now,
        };
        draft.users.push(adminUser);
      } else {
        adminUser.email = email;
        adminUser.passwordHash = passwordHash;
        adminUser.updatedAt = now;
      }
      return { conflict: false as const, adminUser };
    });

    if (outcome.conflict) {
      res.status(409).json({ error: 'Administrator setup has already been completed.' });
      return;
    }

    const token = signSessionToken(outcome.adminUser);
    res.status(201).json({ token, user: toPublicUser(outcome.adminUser) });
  });

  router.post('/auth/register', authRateLimiter(15, 10 * 60 * 1000), async (req: Request, res: Response) => {
    // Public registration strictly disallows ADMIN role via Zod enum.
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const input = parsed.data;
    const email = input.email.toLowerCase();
    if ((input.role === 'DONOR' || input.role === 'RECIPIENT') && !input.organizationName?.trim()) {
      res.status(400).json({ error: 'Organisation name is required for donors and recipients.' });
      return;
    }

    const passwordHash = hashPassword(input.password);
    const coordinates =
      typeof input.lat === 'number' && typeof input.lng === 'number'
        ? { lat: input.lat, lng: input.lng }
        : undefined;

    const outcome = await store.mutate((draft) => {
      if (draft.users.some((u) => u.email.toLowerCase() === email)) {
        return { duplicate: true as const };
      }
      const now = new Date().toISOString();
      const user: UserRecord = {
        id: genId('usr'),
        email,
        passwordHash,
        role: input.role,
        fullName: input.fullName,
        organizationName: input.organizationName?.trim() || undefined,
        organizationType: input.organizationType?.trim() || undefined,
        phone: input.phone,
        address: input.address,
        coordinates,
        foodRequirements: input.foodRequirements,
        preferredCategories: input.preferredCategories,
        strictVegetarian: input.strictVegetarian ?? false,
        availability: input.role === 'VOLUNTEER' ? 'AVAILABLE' : undefined,
        availabilityWindow: input.availabilityWindow,
        verified: false,
        suspended: false,
        isDemoData: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.users.push(user);
      store.pushNotification(draft, {
        roleTarget: 'ADMIN',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: `New ${input.role.toLowerCase()} registration`,
        message: `${user.organizationName || user.fullName} registered and is awaiting verification.`,
      });
      return { duplicate: false as const, user };
    });

    if (outcome.duplicate) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    awsAdapters.putDynamoItem('DYNAMODB_TABLE_USERS', outcome.user.id, toPublicUser(outcome.user) as unknown as Record<string, unknown>).catch(() => {});
    awsAdapters.assignCognitoGroup(outcome.user.email, outcome.user.role).catch(() => {});

    const token = signSessionToken(outcome.user);
    res.status(201).json({ token, user: toPublicUser(outcome.user) });
  });

  router.post('/auth/login', authRateLimiter(15, 10 * 60 * 1000), async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    const envPasscode = process.env.AAKSHAYAA_ADMIN_PASSCODE?.trim();
    const db = store.getSnapshot();

    // Check env-configured admin override first (timing-safe).
    if (envPasscode && safeEqualString(password, envPasscode) && (email === 'admin@aakshayaa.org' || email === db.adminConfig.adminEmail?.toLowerCase())) {
      const adminUser = await store.mutate((draft) => {
        let existing = draft.users.find((u) => u.role === 'ADMIN');
        if (!existing) {
          const now = new Date().toISOString();
          existing = {
            id: genId('usr_admin'),
            email,
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            role: 'ADMIN',
            fullName: 'Platform Administrator',
            organizationName: 'AAKSHAYAA Operations',
            phone: 'Internal',
            address: 'AAKSHAYAA Control Centre',
            verified: true,
            suspended: false,
            isDemoData: false,
            createdAt: now,
            updatedAt: now,
          };
          draft.users.push(existing);
        }
        return existing;
      });
      const token = signSessionToken(adminUser);
      res.json({ token, user: toPublicUser(adminUser) });
      return;
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.suspended) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }
    if (user.passwordHash.startsWith('demo_only:')) {
      res.status(401).json({
        error: 'This is a demonstration account. Use the quick demo sign-in button or register your own account.',
      });
      return;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user);
    res.json({ token, user: toPublicUser(user) });
  });

  // Safe demo session endpoint: strictly restricted to non-admin roles only.
  router.post('/auth/demo-session', authRateLimiter(30, 10 * 60 * 1000), (req: Request, res: Response) => {
    if (!demoModeEnabled()) {
      res.status(403).json({ error: 'Demonstration sign-in is disabled on this deployment.' });
      return;
    }
    const role = String(req.body?.role || '').toUpperCase();
    if (role !== 'DONOR' && role !== 'RECIPIENT' && role !== 'VOLUNTEER') {
      res.status(400).json({ error: 'Demo sign-in is available only for Donor, Recipient, or Volunteer roles.' });
      return;
    }
    const db = store.getSnapshot();
    const user = db.users.find((u) => u.role === role && u.isDemoData && !u.suspended);
    if (!user) {
      res.status(404).json({ error: `No demonstration account available for role ${role}.` });
      return;
    }
    const token = signSessionToken(user);
    res.json({ token, user: toPublicUser(user) });
  });

  router.post('/auth/logout', (req: Request, res: Response) => {
    revokeSessionToken(extractToken(req));
    res.json({ ok: true });
  });

  router.get('/users/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const user = db.users.find((u) => u.id === req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  router.put('/users/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const updated = await store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === req.user!.sub);
      if (!user) return null;
      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
        user.fullName = req.body.fullName.trim().slice(0, 120);
      }
      if (typeof req.body?.phone === 'string' && req.body.phone.trim().length >= 7) {
        user.phone = req.body.phone.trim().slice(0, 30);
      }
      if (typeof req.body?.address === 'string' && req.body.address.trim().length >= 4) {
        user.address = req.body.address.trim().slice(0, 300);
      }
      if (typeof req.body?.availabilityWindow === 'string') {
        user.availabilityWindow = req.body.availabilityWindow.trim().slice(0, 120);
      }
      if (typeof req.body?.foodRequirements === 'string') {
        user.foodRequirements = req.body.foodRequirements.trim().slice(0, 400);
      }
      if (typeof req.body?.strictVegetarian === 'boolean') {
        user.strictVegetarian = req.body.strictVegetarian;
      }
      user.updatedAt = new Date().toISOString();
      return user;
    });
    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  // ---------------------------------------------------------------------------
  // Uploads (S3 Pre-signed URL + Safe Local Demo Upload Fallback)
  // ---------------------------------------------------------------------------
  router.post('/uploads/presign', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const fileName = String(req.body?.fileName || 'food-image.jpg');
    const contentType = String(req.body?.contentType || 'image/jpeg');
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(contentType)) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
      return;
    }
    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const safeName = fileName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'upload';
    const key = `donations/${req.user!.sub}/${Date.now()}-${safeName}.${ext}`;
    try {
      const presigned = await awsAdapters.createPresignedUploadUrl(key, contentType);
      res.json(presigned);
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to generate upload URL.' });
    }
  });

  router.post('/uploads/local', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const contentType = String(req.body?.contentType || '');
    const dataBase64 = String(req.body?.dataBase64 || '');
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const ext = extMap[contentType];
    if (!ext) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are accepted.' });
      return;
    }
    const cleanB64 = dataBase64.replace(/^data:image\/(jpeg|png|webp);base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length < 12 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be valid and under 4 MB.' });
      return;
    }

    // Verify actual magic bytes match declared MIME type to block disguised files
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    const validSignature =
      (contentType === 'image/jpeg' && isJpeg) ||
      (contentType === 'image/png' && isPng) ||
      (contentType === 'image/webp' && isWebp);
    if (!validSignature) {
      res.status(400).json({ error: 'Uploaded file contents do not match a valid image format.' });
      return;
    }

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/${filename}`, mode: 'local_demo' });
  });

  router.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(getIdParam(req, 'filename'));
    if (!/^\d+-[a-f0-9]{12}\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Uploaded file not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.sendFile(filePath);
  });

  // ---------------------------------------------------------------------------
  // Donations CRUD
  // ---------------------------------------------------------------------------
  router.get('/donations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const role = req.user!.role;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let list = db.donations.map((d) => ({
      ...d,
      safetyStatus: d.status === 'COMPLETED' || d.status === 'CANCELLED' ? d.safetyStatus : computeSafetyStatus(d.safeConsumptionDeadline),
    }));

    if (role === 'DONOR') {
      list = list.filter((d) => d.donorId === req.user!.sub);
    } else if (role === 'RECIPIENT') {
      list = list.filter(
        (d) =>
          (d.status === 'AVAILABLE' || d.status === 'PARTIALLY_ALLOCATED') &&
          d.safetyStatus !== 'EXPIRED' &&
          d.remainingQuantity > 0
      );
    }

    if (statusFilter && statusFilter !== 'ALL') {
      list = list.filter((d) => d.status === statusFilter);
    }
    if (categoryFilter && categoryFilter !== 'ALL') {
      list = list.filter((d) => d.category === categoryFilter);
    }
    if (search) {
      list = list.filter(
        (d) =>
          d.foodName.toLowerCase().includes(search) ||
          d.donorName.toLowerCase().includes(search) ||
          d.category.toLowerCase().includes(search) ||
          d.pickupAddress.toLowerCase().includes(search)
      );
    }

    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ donations: list });
  });

  router.get('/donations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const donation = db.donations.find((d) => d.id === getIdParam(req));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }
    const role = req.user!.role;
    if (role === 'DONOR' && donation.donorId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only view your own donation records.' });
      return;
    }
    if (role === 'RECIPIENT') {
      const safety = computeSafetyStatus(donation.safeConsumptionDeadline);
      const isAllocatedToMe = db.allocations.some(
        (a) => a.donationId === donation.id && a.recipientId === req.user!.sub
      );
      const isOpen =
        (donation.status === 'AVAILABLE' || donation.status === 'PARTIALLY_ALLOCATED') &&
        safety !== 'EXPIRED' &&
        donation.remainingQuantity > 0;
      if (!isOpen && !isAllocatedToMe) {
        res.status(403).json({ error: 'This donation is not available to your organisation.' });
        return;
      }
    }
    if (role === 'VOLUNTEER') {
      const linked = db.deliveries.some(
        (del) => del.donationId === donation.id && (del.volunteerId === req.user!.sub || del.status === 'AVAILABLE')
      );
      if (!linked) {
        res.status(403).json({ error: 'You are not assigned to this donation.' });
        return;
      }
    }
    res.json({ donation });
  });

  router.post('/donations', requireAuth, requireRole('DONOR'), async (req: AuthenticatedRequest, res: Response) => {
    const parsed = donationCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const input = parsed.data;
    if (!isSafeImageUrl(input.imageUrl)) {
      res.status(400).json({ error: 'Invalid food image URL.' });
      return;
    }
    const prepMs = new Date(input.preparationTime).getTime();
    const deadlineMs = new Date(input.safeConsumptionDeadline).getTime();
    if (!Number.isFinite(prepMs) || !Number.isFinite(deadlineMs)) {
      res.status(400).json({ error: 'Provide valid preparation and deadline timestamps.' });
      return;
    }
    if (deadlineMs <= Date.now()) {
      res.status(400).json({ error: 'Safe consumption deadline must be in the future.' });
      return;
    }
    if (deadlineMs <= prepMs) {
      res.status(400).json({ error: 'Safe consumption deadline must be after the preparation time.' });
      return;
    }

    const dbSnap = store.getSnapshot();
    const donor = dbSnap.users.find((u) => u.id === req.user!.sub);
    if (!donor) {
      res.status(404).json({ error: 'Donor account not found.' });
      return;
    }

    const now = new Date().toISOString();
    const safetyStatus = computeSafetyStatus(input.safeConsumptionDeadline);
    const donation: DonationRecord = {
      id: genId('don'),
      donorId: donor.id,
      donorName: donor.organizationName || donor.fullName,
      foodName: input.foodName,
      category: input.category,
      description: input.description,
      quantity: input.quantity,
      remainingQuantity: input.quantity,
      unit: input.unit,
      estimatedMeals: estimateMeals(input.quantity, input.unit),
      preparationTime: new Date(input.preparationTime).toISOString(),
      safeConsumptionDeadline: new Date(input.safeConsumptionDeadline).toISOString(),
      storageCondition: input.storageCondition,
      pickupAddress: input.pickupAddress,
      coordinates:
        typeof input.lat === 'number' && typeof input.lng === 'number'
          ? { lat: input.lat, lng: input.lng }
          : donor.coordinates,
      imageUrl: input.imageUrl || undefined,
      handlingNotes: input.handlingNotes,
      status: 'AVAILABLE',
      safetyStatus,
      isDemoData: false,
      createdAt: now,
      updatedAt: now,
    };

    await store.mutate((draft) => {
      draft.donations.unshift(donation);
      store.pushNotification(draft, {
        roleTarget: 'RECIPIENT',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: `New donation listed: ${donation.foodName}`,
        message: `${donation.quantity} ${donation.unit} (${donation.category}) available from ${donation.donorName}.`,
      });
    });

    awsAdapters.putDynamoItem('DYNAMODB_TABLE_DONATIONS', donation.id, donation as unknown as Record<string, unknown>).catch(() => {});
    awsAdapters.publishNotification(`New donation: ${donation.foodName}`, `${donation.quantity} ${donation.unit} available`, 'DonationCreated').catch(() => {});

    res.status(201).json({ donation });
  });

  router.put('/donations/:id', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const parsed = donationUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const id = getIdParam(req);
    const input = parsed.data;
    if (!isSafeImageUrl(input.imageUrl)) {
      res.status(400).json({ error: 'Invalid food image URL.' });
      return;
    }

    const result = await store.mutate((draft) => {
      const donation = draft.donations.find((d) => d.id === id);
      if (!donation) return { error: 'Donation not found.', code: 404 as const };
      if (req.user!.role === 'DONOR' && donation.donorId !== req.user!.sub) {
        return { error: 'You can only edit your own donations.', code: 403 as const };
      }
      if (donation.status === 'COMPLETED' || donation.status === 'CANCELLED') {
        return { error: 'Completed or cancelled donations cannot be modified.', code: 400 as const };
      }

      const allocatedSoFar = donation.quantity - donation.remainingQuantity;
      if (typeof input.quantity === 'number') {
        if (input.quantity < allocatedSoFar) {
          return {
            error: `Quantity cannot be lower than already allocated amount (${allocatedSoFar} ${donation.unit}).`,
            code: 400 as const,
          };
        }
        donation.quantity = input.quantity;
        donation.remainingQuantity = input.quantity - allocatedSoFar;
        donation.estimatedMeals = estimateMeals(input.quantity, input.unit || donation.unit);
      }
      if (input.foodName) donation.foodName = input.foodName;
      if (input.category) donation.category = input.category;
      if (input.description) donation.description = input.description;
      if (input.unit) donation.unit = input.unit;
      if (input.storageCondition) donation.storageCondition = input.storageCondition;
      if (input.pickupAddress) donation.pickupAddress = input.pickupAddress;
      if (input.handlingNotes !== undefined) donation.handlingNotes = input.handlingNotes;
      if (input.imageUrl !== undefined) donation.imageUrl = input.imageUrl || undefined;
      if (input.preparationTime) donation.preparationTime = new Date(input.preparationTime).toISOString();
      if (input.safeConsumptionDeadline) {
        const nextDeadlineMs = new Date(input.safeConsumptionDeadline).getTime();
        const prepMs = new Date(donation.preparationTime).getTime();
        if (!Number.isFinite(nextDeadlineMs) || nextDeadlineMs <= prepMs) {
          return {
            error: 'Safe consumption deadline must be a valid timestamp after the preparation time.',
            code: 400 as const,
          };
        }
        donation.safeConsumptionDeadline = new Date(nextDeadlineMs).toISOString();
        donation.safetyStatus = computeSafetyStatus(donation.safeConsumptionDeadline);
      }
      if (typeof input.lat === 'number' && typeof input.lng === 'number') {
        donation.coordinates = { lat: input.lat, lng: input.lng };
      }
      donation.updatedAt = new Date().toISOString();
      return { donation };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }
    res.json({ donation: result.donation });
  });

  router.delete('/donations/:id', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const result = await store.mutate((draft) => {
      const donation = draft.donations.find((d) => d.id === id);
      if (!donation) return { error: 'Donation not found.', code: 404 as const };
      if (req.user!.role === 'DONOR' && donation.donorId !== req.user!.sub) {
        return { error: 'You can only cancel your own donations.', code: 403 as const };
      }
      if (donation.remainingQuantity < donation.quantity && req.user!.role !== 'ADMIN') {
        return {
          error: 'Cannot cancel a donation that already has active allocations.',
          code: 409 as const,
        };
      }
      donation.status = 'CANCELLED';
      donation.remainingQuantity = 0;
      donation.updatedAt = new Date().toISOString();
      return { donation };
    });
    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }
    res.json({ donation: result.donation });
  });

  // ---------------------------------------------------------------------------
  // Recipient Requests
  // ---------------------------------------------------------------------------
  router.get('/requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    let requests = db.requests;
    if (req.user!.role === 'RECIPIENT') {
      requests = requests.filter((r) => r.recipientId === req.user!.sub);
    }
    requests = [...requests].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ requests });
  });

  router.post('/requests', requireAuth, requireRole('RECIPIENT'), async (req: AuthenticatedRequest, res: Response) => {
    const parsed = requestCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const input = parsed.data;
    const dbSnap = store.getSnapshot();
    const recipient = dbSnap.users.find((u) => u.id === req.user!.sub);
    if (!recipient) {
      res.status(404).json({ error: 'Recipient account not found.' });
      return;
    }

    const now = new Date().toISOString();
    const requestRecord: RecipientRequestRecord = {
      id: genId('req'),
      recipientId: recipient.id,
      recipientName: recipient.organizationName || recipient.fullName,
      organizationType: recipient.organizationType,
      requiredQuantity: input.requiredQuantity,
      fulfilledQuantity: 0,
      unit: input.unit,
      preferredCategories: input.preferredCategories,
      strictVegetarian: input.strictVegetarian,
      urgency: input.urgency,
      requiredBy: new Date(input.requiredBy).toISOString(),
      address: input.address,
      coordinates:
        typeof input.lat === 'number' && typeof input.lng === 'number'
          ? { lat: input.lat, lng: input.lng }
          : recipient.coordinates,
      notes: input.notes,
      status: 'OPEN',
      isDemoData: false,
      createdAt: now,
      updatedAt: now,
    };

    await store.mutate((draft) => {
      draft.requests.unshift(requestRecord);
      store.pushNotification(draft, {
        roleTarget: 'DONOR',
        channel: 'SNS_CONTRACT',
        severity: input.urgency === 'CRITICAL' ? 'WARNING' : 'INFO',
        title: `New food requirement: ${requestRecord.recipientName}`,
        message: `Needs ${requestRecord.requiredQuantity} ${requestRecord.unit} (${requestRecord.preferredCategories.join(', ')}), urgency: ${requestRecord.urgency}.`,
      });
    });

    res.status(201).json({ request: requestRecord });
  });

  router.put('/requests/:id', requireAuth, requireRole('RECIPIENT', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const result = await store.mutate((draft) => {
      const target = draft.requests.find((r) => r.id === id);
      if (!target) return { error: 'Request not found.', code: 404 as const };
      if (req.user!.role === 'RECIPIENT' && target.recipientId !== req.user!.sub) {
        return { error: 'Cannot modify another organisation’s request.', code: 403 as const };
      }
      if (req.body?.status === 'CANCELLED') {
        target.status = 'CANCELLED';
      }
      if (typeof req.body?.requiredQuantity === 'number') {
        if (!Number.isFinite(req.body.requiredQuantity) || req.body.requiredQuantity > 50000 || req.body.requiredQuantity < target.fulfilledQuantity) {
          return { error: 'Required quantity must be a valid number between fulfilled quantity and 50,000.', code: 400 as const };
        }
        target.requiredQuantity = req.body.requiredQuantity;
      }
      target.updatedAt = new Date().toISOString();
      return { request: target };
    });
    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }
    res.json({ request: result.request });
  });

  // ---------------------------------------------------------------------------
  // Intelligent Weighted Matching Engine Endpoints
  // ---------------------------------------------------------------------------
  router.get('/matching/requests/:requestId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const requestRecord = db.requests.find((r) => r.id === getIdParam(req, 'requestId'));
    if (!requestRecord) {
      res.status(404).json({ error: 'Recipient request not found.' });
      return;
    }
    if (req.user!.role === 'RECIPIENT' && requestRecord.recipientId !== req.user!.sub) {
      res.status(403).json({ error: 'Access denied to this request’s matches.' });
      return;
    }
    if (req.user!.role !== 'RECIPIENT' && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Access denied to request-level matching.' });
      return;
    }
    const matches = rankMatchesForRequest(requestRecord, db.donations);
    res.json({ request: requestRecord, matches });
  });

  router.get('/matching/:donationId', requireAuth, requireRole('DONOR', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const donation = db.donations.find((d) => d.id === getIdParam(req, 'donationId'));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }
    if (req.user!.role === 'DONOR' && donation.donorId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only view matching organisations for your own donations.' });
      return;
    }
    const matches = rankMatchesForDonation(donation, db.requests);
    res.json({ donation, matches });
  });

  // ---------------------------------------------------------------------------
  // Allocations (Atomic remaining-inventory checks!)
  // ---------------------------------------------------------------------------
  router.get('/allocations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    let list = db.allocations;
    if (req.user!.role === 'DONOR') {
      list = list.filter((a) => a.donorId === req.user!.sub);
    } else if (req.user!.role === 'RECIPIENT') {
      list = list.filter((a) => a.recipientId === req.user!.sub);
    }
    list = [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ allocations: list });
  });

  router.post('/allocations', requireAuth, requireRole('DONOR', 'RECIPIENT'), async (req: AuthenticatedRequest, res: Response) => {
    const parsed = allocationCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const { donationId, requestId, allocatedQuantity } = parsed.data;
    const role = req.user!.role;

    const result = await store.mutate((draft) => {
      const donation = draft.donations.find((d) => d.id === donationId);
      const requestRecord = draft.requests.find((r) => r.id === requestId);
      if (!donation) return { error: 'Donation not found.', code: 404 as const };
      if (!requestRecord) return { error: 'Recipient request not found.', code: 404 as const };

      if (role === 'DONOR' && donation.donorId !== req.user!.sub) {
        return { error: 'You can only allocate your own donations.', code: 403 as const };
      }
      if (role === 'RECIPIENT' && requestRecord.recipientId !== req.user!.sub) {
        return { error: 'You can only allocate to your own organisation’s request.', code: 403 as const };
      }

      const match = evaluateMatch(donation, requestRecord);
      if (!match.eligible) {
        return { error: match.disqualificationReason || 'Donation is ineligible for matching.', code: 409 as const };
      }

      if (allocatedQuantity > donation.remainingQuantity) {
        return {
          error: `Requested allocation (${allocatedQuantity} ${donation.unit}) exceeds remaining inventory (${donation.remainingQuantity} ${donation.unit}).`,
          code: 409 as const,
        };
      }
      const openNeeded = requestRecord.requiredQuantity - requestRecord.fulfilledQuantity;
      if (allocatedQuantity > openNeeded) {
        return {
          error: `Allocation (${allocatedQuantity} ${donation.unit}) exceeds remaining requirement (${openNeeded} ${donation.unit}).`,
          code: 409 as const,
        };
      }

      // Duplicate pending allocation prevention
      const existingPending = draft.allocations.find(
        (a) => a.donationId === donationId && a.requestId === requestId && (a.status === 'PENDING' || a.status === 'ACCEPTED')
      );
      if (existingPending) {
        return {
          error: 'An active allocation already exists between this donation and request.',
          code: 409 as const,
        };
      }

      const now = new Date().toISOString();
      const allocation: AllocationRecord = {
        id: genId('alloc'),
        donationId: donation.id,
        requestId: requestRecord.id,
        donorId: donation.donorId,
        donorName: donation.donorName,
        recipientId: requestRecord.recipientId,
        recipientName: requestRecord.recipientName,
        foodName: donation.foodName,
        category: donation.category,
        allocatedQuantity,
        unit: donation.unit,
        estimatedMeals: estimateMeals(allocatedQuantity, donation.unit),
        matchScore: match.totalScore,
        distanceKm: match.distanceKm,
        initiatedBy: role === 'DONOR' ? 'DONOR' : 'RECIPIENT',
        status: 'PENDING',
        isDemoData: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.allocations.unshift(allocation);

      store.pushNotification(draft, {
        userId: role === 'DONOR' ? requestRecord.recipientId : donation.donorId,
        roleTarget: role === 'DONOR' ? 'RECIPIENT' : 'DONOR',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: `New allocation offer: ${donation.foodName}`,
        message: `${role === 'DONOR' ? donation.donorName : requestRecord.recipientName} proposed ${allocatedQuantity} ${donation.unit} (match score ${match.totalScore}%).`,
      });

      return { allocation };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }

    awsAdapters.publishNotification(
      `Allocation proposed: ${result.allocation.foodName}`,
      `${result.allocation.allocatedQuantity} ${result.allocation.unit} between ${result.allocation.donorName} and ${result.allocation.recipientName}`,
      'AllocationCreated'
    ).catch(() => {});

    res.status(201).json({ allocation: result.allocation });
  });

  router.put('/allocations/:id', requireAuth, requireRole('DONOR', 'RECIPIENT', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const action = String(req.body?.status || '').toUpperCase();
    if (!['ACCEPTED', 'REJECTED', 'CANCELLED'].includes(action)) {
      res.status(400).json({ error: 'Valid allocation status update required (ACCEPTED, REJECTED, CANCELLED).' });
      return;
    }

    const result = await store.mutate((draft) => {
      const allocation = draft.allocations.find((a) => a.id === id);
      if (!allocation) return { error: 'Allocation not found.', code: 404 as const };

      const isDonor = req.user!.sub === allocation.donorId;
      const isRecipient = req.user!.sub === allocation.recipientId;
      const isAdmin = req.user!.role === 'ADMIN';
      if (!isDonor && !isRecipient && !isAdmin) {
        return { error: 'You are not authorized to update this allocation.', code: 403 as const };
      }

      if (allocation.status !== 'PENDING') {
        return { error: `Allocation is already ${allocation.status}.`, code: 409 as const };
      }

      const now = new Date().toISOString();

      if (action === 'ACCEPTED') {
        const donation = draft.donations.find((d) => d.id === allocation.donationId);
        const requestRecord = draft.requests.find((r) => r.id === allocation.requestId);
        if (!donation || !requestRecord) {
          return { error: 'Related donation or request record is missing.', code: 404 as const };
        }
        const safety = computeSafetyStatus(donation.safeConsumptionDeadline);
        if (safety === 'EXPIRED' || donation.status === 'EXPIRED' || donation.status === 'CANCELLED') {
          return { error: 'Cannot accept allocation: donation has expired or been cancelled.', code: 409 as const };
        }
        if (allocation.allocatedQuantity > donation.remainingQuantity) {
          return {
            error: `Insufficient remaining inventory (${donation.remainingQuantity} ${donation.unit} left).`,
            code: 409 as const,
          };
        }

        // Atomic inventory reservation
        donation.remainingQuantity -= allocation.allocatedQuantity;
        donation.status = donation.remainingQuantity === 0 ? 'FULLY_ALLOCATED' : 'PARTIALLY_ALLOCATED';
        donation.updatedAt = now;

        requestRecord.fulfilledQuantity += allocation.allocatedQuantity;
        requestRecord.status =
          requestRecord.fulfilledQuantity >= requestRecord.requiredQuantity
            ? 'FULFILLED'
            : 'PARTIALLY_FULFILLED';
        requestRecord.updatedAt = now;

        const delivery: DeliveryRecord = {
          id: genId('del'),
          allocationId: allocation.id,
          donationId: donation.id,
          donorId: donation.donorId,
          donorName: donation.donorName,
          recipientId: requestRecord.recipientId,
          recipientName: requestRecord.recipientName,
          foodName: donation.foodName,
          category: donation.category,
          quantity: allocation.allocatedQuantity,
          unit: donation.unit,
          estimatedMeals: allocation.estimatedMeals,
          pickupAddress: donation.pickupAddress,
          pickupCoordinates: donation.coordinates,
          recipientAddress: requestRecord.address,
          recipientCoordinates: requestRecord.coordinates,
          distanceKm: calculateHaversineKm(donation.coordinates, requestRecord.coordinates),
          safeConsumptionDeadline: donation.safeConsumptionDeadline,
          instructions:
            donation.handlingNotes ||
            `Collect ${allocation.allocatedQuantity} ${donation.unit} safely and confirm temperature/packaging on pickup.`,
          status: 'AVAILABLE',
          version: 1,
          isDemoData: false,
          createdAt: now,
          updatedAt: now,
        };
        draft.deliveries.unshift(delivery);
        allocation.status = 'ACCEPTED';
        allocation.deliveryId = delivery.id;
        allocation.updatedAt = now;

        store.pushNotification(draft, {
          roleTarget: 'VOLUNTEER',
          channel: 'SNS_CONTRACT',
          severity: 'SUCCESS',
          title: `Pickup task available: ${donation.foodName}`,
          message: `${allocation.allocatedQuantity} ${donation.unit} from ${donation.donorName} to ${requestRecord.recipientName}.`,
        });

        return { allocation, delivery };
      }

      allocation.status = action as AllocationRecord['status'];
      allocation.updatedAt = now;
      return { allocation };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }

    res.json(result);
  });

  // ---------------------------------------------------------------------------
  // Volunteer Portal & Atomic Assignment Claiming
  // ---------------------------------------------------------------------------
  router.get('/volunteers/tasks', requireAuth, requireRole('VOLUNTEER', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const available = db.deliveries.filter((d) => d.status === 'AVAILABLE');
    const mine = db.deliveries.filter(
      (d) => d.volunteerId === req.user!.sub && d.status !== 'CONFIRMED' && d.status !== 'CANCELLED'
    );
    const completed = db.deliveries.filter(
      (d) => d.volunteerId === req.user!.sub && (d.status === 'CONFIRMED' || d.status === 'DELIVERED')
    );
    res.json({ available, active: mine, completed });
  });

  router.put('/volunteers/availability', requireAuth, requireRole('VOLUNTEER'), async (req: AuthenticatedRequest, res: Response) => {
    const nextAvail = String(req.body?.availability || '').toUpperCase();
    if (!['AVAILABLE', 'BUSY', 'OFFLINE'].includes(nextAvail)) {
      res.status(400).json({ error: 'Invalid availability status.' });
      return;
    }
    const updated = await store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === req.user!.sub);
      if (!user) return null;
      user.availability = nextAvail as UserRecord['availability'];
      user.updatedAt = new Date().toISOString();
      return user;
    });
    if (!updated) {
      res.status(404).json({ error: 'Volunteer not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  // Atomic claim: prevents two volunteers from accepting the same pickup task.
  router.post('/volunteers/assignments', requireAuth, requireRole('VOLUNTEER'), async (req: AuthenticatedRequest, res: Response) => {
    const deliveryId = String(req.body?.deliveryId || '').trim();
    if (!deliveryId) {
      res.status(400).json({ error: 'Delivery task ID is required.' });
      return;
    }

    const dbSnap = store.getSnapshot();
    const volunteer = dbSnap.users.find((u) => u.id === req.user!.sub);
    if (!volunteer) {
      res.status(404).json({ error: 'Volunteer account not found.' });
      return;
    }

    const result = await store.mutate((draft) => {
      const delivery = draft.deliveries.find((d) => d.id === deliveryId);
      if (!delivery) return { error: 'Pickup assignment not found.', code: 404 as const };
      if (delivery.status !== 'AVAILABLE' || delivery.volunteerId) {
        return {
          error: 'This assignment has already been claimed by another volunteer.',
          code: 409 as const,
        };
      }
      const now = new Date().toISOString();
      delivery.status = 'ACCEPTED';
      delivery.volunteerId = volunteer.id;
      delivery.volunteerName = volunteer.fullName;
      delivery.version += 1;
      delivery.updatedAt = now;

      store.pushNotification(draft, {
        userId: delivery.donorId,
        roleTarget: 'DONOR',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: `Volunteer assigned: ${volunteer.fullName}`,
        message: `${volunteer.fullName} accepted pickup for ${delivery.foodName} (${delivery.quantity} ${delivery.unit}).`,
      });
      store.pushNotification(draft, {
        userId: delivery.recipientId,
        roleTarget: 'RECIPIENT',
        channel: 'SNS_CONTRACT',
        severity: 'INFO',
        title: `Volunteer dispatched: ${volunteer.fullName}`,
        message: `Heading to collect ${delivery.foodName} from ${delivery.donorName}.`,
      });
      return { delivery };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }

    awsAdapters.claimDeliveryConditional(deliveryId, volunteer.id, volunteer.fullName).catch(() => {});
    awsAdapters.publishNotification(
      `Volunteer assigned: ${result.delivery.foodName}`,
      `${volunteer.fullName} claimed delivery ${deliveryId}`,
      'VolunteerAssigned'
    ).catch(() => {});

    res.json({ delivery: result.delivery });
  });

  router.put('/volunteers/assignments/:id', requireAuth, requireRole('VOLUNTEER'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const nextStatus = String(req.body?.status || '').toUpperCase();
    if (nextStatus !== 'PICKED_UP' && nextStatus !== 'DELIVERED') {
      res.status(400).json({ error: 'Allowed transitions: PICKED_UP or DELIVERED.' });
      return;
    }

    const result = await store.mutate((draft) => {
      const delivery = draft.deliveries.find((d) => d.id === id);
      if (!delivery) return { error: 'Assignment not found.', code: 404 as const };
      if (delivery.volunteerId !== req.user!.sub) {
        return { error: 'Only the assigned volunteer can update this pickup.', code: 403 as const };
      }
      if (nextStatus === 'PICKED_UP' && delivery.status !== 'ACCEPTED') {
        return { error: `Cannot mark PICKED_UP from status ${delivery.status}.`, code: 409 as const };
      }
      if (nextStatus === 'DELIVERED' && delivery.status !== 'PICKED_UP') {
        return { error: `Mark the food as PICKED_UP before confirming delivery.`, code: 409 as const };
      }
      const now = new Date().toISOString();
      delivery.status = nextStatus;
      delivery.version += 1;
      delivery.updatedAt = now;
      if (nextStatus === 'PICKED_UP') {
        delivery.pickedUpAt = now;
        store.pushNotification(draft, {
          userId: delivery.recipientId,
          roleTarget: 'RECIPIENT',
          channel: 'SNS_CONTRACT',
          severity: 'INFO',
          title: `Food picked up: ${delivery.foodName}`,
          message: `${delivery.volunteerName} has collected ${delivery.quantity} ${delivery.unit} and is en route.`,
        });
      } else if (nextStatus === 'DELIVERED') {
        delivery.deliveredAt = now;
        delivery.volunteerConfirmedAt = now;
        store.pushNotification(draft, {
          userId: delivery.recipientId,
          roleTarget: 'RECIPIENT',
          channel: 'SNS_CONTRACT',
          severity: 'SUCCESS',
          title: `Delivery completed — please confirm receipt`,
          message: `${delivery.volunteerName} marked ${delivery.foodName} delivered. Confirm receipt to verify impact.`,
        });
      }
      return { delivery };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }
    res.json({ delivery: result.delivery });
  });

  // ---------------------------------------------------------------------------
  // Deliveries Tracking & Confirmation
  // ---------------------------------------------------------------------------
  router.get('/deliveries', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    let list = db.deliveries;
    if (req.user!.role === 'DONOR') {
      list = list.filter((d) => d.donorId === req.user!.sub);
    } else if (req.user!.role === 'RECIPIENT') {
      list = list.filter((d) => d.recipientId === req.user!.sub);
    } else if (req.user!.role === 'VOLUNTEER') {
      list = list.filter((d) => d.volunteerId === req.user!.sub || d.status === 'AVAILABLE');
    }
    list = [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ deliveries: list });
  });

  router.put('/deliveries/:id/status', requireAuth, requireRole('VOLUNTEER', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const nextStatus = String(req.body?.status || '').toUpperCase();
    if (!['PICKED_UP', 'DELIVERED', 'CANCELLED'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid delivery status.' });
      return;
    }
    const result = await store.mutate((draft) => {
      const delivery = draft.deliveries.find((d) => d.id === id);
      if (!delivery) return { error: 'Delivery not found.', code: 404 as const };
      if (req.user!.role === 'VOLUNTEER' && delivery.volunteerId !== req.user!.sub) {
        return { error: 'Only the assigned volunteer may update this delivery.', code: 403 as const };
      }
      const now = new Date().toISOString();
      delivery.status = nextStatus as DeliveryRecord['status'];
      delivery.version += 1;
      delivery.updatedAt = now;
      if (nextStatus === 'PICKED_UP') delivery.pickedUpAt = now;
      if (nextStatus === 'DELIVERED') {
        delivery.deliveredAt = now;
        delivery.volunteerConfirmedAt = now;
      }
      return { delivery };
    });
    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }
    res.json({ delivery: result.delivery });
  });

  router.post('/deliveries/:id/confirm', requireAuth, requireRole('RECIPIENT', 'VOLUNTEER'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const role = req.user!.role;

    const result = await store.mutate((draft) => {
      const delivery = draft.deliveries.find((d) => d.id === id);
      if (!delivery) return { error: 'Delivery not found.', code: 404 as const };

      const now = new Date().toISOString();

      if (role === 'VOLUNTEER') {
        if (delivery.volunteerId !== req.user!.sub) {
          return { error: 'Only the assigned volunteer can confirm delivery.', code: 403 as const };
        }
        if (delivery.status !== 'PICKED_UP' && delivery.status !== 'ACCEPTED') {
          return { error: `Delivery cannot be confirmed from status ${delivery.status}.`, code: 409 as const };
        }
        delivery.status = 'DELIVERED';
        delivery.deliveredAt = now;
        delivery.volunteerConfirmedAt = now;
        delivery.version += 1;
        delivery.updatedAt = now;
        return { delivery };
      }

      // RECIPIENT confirms received food -> closes allocation & updates donation completion!
      if (delivery.recipientId !== req.user!.sub) {
        return { error: 'Only the receiving organisation can confirm receipt.', code: 403 as const };
      }
      if (delivery.status !== 'DELIVERED' && delivery.status !== 'PICKED_UP') {
        return { error: 'Food must be delivered before confirming receipt.', code: 409 as const };
      }
      delivery.status = 'CONFIRMED';
      delivery.recipientConfirmedAt = now;
      delivery.deliveredAt = delivery.deliveredAt || now;
      delivery.version += 1;
      delivery.updatedAt = now;

      const allocation = draft.allocations.find((a) => a.id === delivery.allocationId);
      if (allocation) {
        allocation.status = 'COMPLETED';
        allocation.updatedAt = now;
      }

      const donation = draft.donations.find((d) => d.id === delivery.donationId);
      if (donation) {
        const openAllocsForDonation = draft.allocations.filter(
          (a) => a.donationId === donation.id && (a.status === 'PENDING' || a.status === 'ACCEPTED')
        );
        if (donation.remainingQuantity === 0 && openAllocsForDonation.length === 0) {
          donation.status = 'COMPLETED';
          donation.updatedAt = now;
        }
      }

      store.pushNotification(draft, {
        userId: delivery.donorId,
        roleTarget: 'DONOR',
        channel: 'SNS_CONTRACT',
        severity: 'SUCCESS',
        title: `Receipt confirmed: ${delivery.foodName}`,
        message: `${delivery.recipientName} verified receipt of ${delivery.quantity} ${delivery.unit} (${delivery.estimatedMeals} meals).`,
      });
      return { delivery };
    });

    if ('error' in result) {
      res.status(result.code ?? 400).json({ error: result.error });
      return;
    }

    awsAdapters.publishNotification(
      `Receipt verified: ${result.delivery.foodName}`,
      `${result.delivery.recipientName} confirmed ${result.delivery.estimatedMeals} meals`,
      'DeliveryConfirmed'
    ).catch(() => {});

    res.json({ delivery: result.delivery });
  });

  // ---------------------------------------------------------------------------
  // Notifications & Complaints
  // ---------------------------------------------------------------------------
  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const list = db.notifications
      .filter((n) => n.userId === req.user!.sub || n.roleTarget === 'ALL' || n.roleTarget === req.user!.role || req.user!.role === 'ADMIN')
      .slice(0, 30)
      .map((n) => ({
        ...n,
        read: n.readBy.includes(req.user!.sub),
      }));
    res.json({ notifications: list });
  });

  router.put('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    await store.mutate((draft) => {
      const target = draft.notifications.find((n) => n.id === id);
      if (!target) return;
      const visible =
        target.userId === req.user!.sub ||
        target.roleTarget === 'ALL' ||
        target.roleTarget === req.user!.role ||
        req.user!.role === 'ADMIN';
      if (visible && !target.readBy.includes(req.user!.sub)) {
        target.readBy.push(req.user!.sub);
      }
    });
    res.json({ ok: true });
  });

  router.post('/complaints', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const parsed = complaintCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parseZodError(parsed.error) });
      return;
    }
    const now = new Date().toISOString();
    const complaint = await store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === req.user!.sub);
      const record = {
        id: genId('cmp'),
        reporterId: req.user!.sub,
        reporterName: user?.organizationName || user?.fullName || req.user!.email,
        reporterRole: req.user!.role,
        subject: parsed.data.subject,
        description: parsed.data.description,
        relatedDonationId: parsed.data.relatedDonationId || undefined,
        status: 'OPEN' as const,
        createdAt: now,
        updatedAt: now,
      };
      draft.complaints.unshift(record);
      return record;
    });
    res.status(201).json({ complaint });
  });

  // ---------------------------------------------------------------------------
  // Protected Admin Control Centre
  // ---------------------------------------------------------------------------
  router.get('/admin/analytics', requireAuth, requireRole('ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    const users = db.users.map(toPublicUser);
    const verifiedDeliveries = db.deliveries.filter((d) => d.status === 'CONFIRMED');
    res.json({
      totals: {
        totalUsers: users.length,
        donors: users.filter((u) => u.role === 'DONOR').length,
        ngos: users.filter((u) => u.role === 'RECIPIENT').length,
        activeVolunteers: users.filter((u) => u.role === 'VOLUNTEER' && !u.suspended).length,
        totalDonations: db.donations.length,
        successfulDeliveries: verifiedDeliveries.length,
        verifiedMealsDelivered: verifiedDeliveries.reduce((sum, d) => sum + d.estimatedMeals, 0),
        totalMealsRegistered: db.donations.reduce((sum, d) => sum + d.estimatedMeals, 0),
        pendingVerifications: users.filter((u) => !u.verified && u.role !== 'ADMIN').length,
        expiredDonations: db.donations.filter((d) => d.status === 'EXPIRED').length,
        openComplaints: db.complaints.filter((c) => c.status !== 'RESOLVED').length,
      },
      lastSafetyScanAt: db.adminConfig.lastSafetyScanAt || null,
      aws: getAwsServicesStatus(),
    });
  });

  router.get('/admin/users', requireAuth, requireRole('ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    res.json({ users: db.users.map(toPublicUser) });
  });

  router.put('/admin/users/:id/verify', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    if (typeof req.body?.verified !== 'boolean') {
      res.status(400).json({ error: 'Explicit boolean field "verified" is required.' });
      return;
    }
    const verified = req.body.verified;
    const updated = await store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === id);
      if (!user) return null;
      user.verified = verified;
      user.updatedAt = new Date().toISOString();
      store.pushNotification(draft, {
        userId: user.id,
        roleTarget: user.role,
        channel: 'SNS_CONTRACT',
        severity: verified ? 'SUCCESS' : 'INFO',
        title: verified ? 'Organisation verified' : 'Verification status updated',
        message: verified
          ? `${user.organizationName || user.fullName} has been verified by AAKSHAYAA Admin.`
          : `Verification was revoked for review.`,
      });
      return user;
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  router.put('/admin/users/:id/suspend', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    if (typeof req.body?.suspended !== 'boolean') {
      res.status(400).json({ error: 'Explicit boolean field "suspended" is required.' });
      return;
    }
    const suspended = req.body.suspended;
    const updated = await store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === id);
      if (!user || user.role === 'ADMIN') return null;
      user.suspended = suspended;
      user.updatedAt = new Date().toISOString();
      return user;
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found or cannot suspend administrator.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  router.get('/admin/complaints', requireAuth, requireRole('ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
    const db = store.getSnapshot();
    res.json({ complaints: db.complaints });
  });

  router.put('/admin/complaints/:id', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const id = getIdParam(req);
    const status = String(req.body?.status || 'RESOLVED').toUpperCase();
    const note = typeof req.body?.resolutionNote === 'string' ? req.body.resolutionNote.trim().slice(0, 400) : '';
    const updated = await store.mutate((draft) => {
      const c = draft.complaints.find((item) => item.id === id);
      if (!c) return null;
      c.status = status === 'IN_REVIEW' ? 'IN_REVIEW' : 'RESOLVED';
      c.resolutionNote = note || undefined;
      c.updatedAt = new Date().toISOString();
      return c;
    });
    if (!updated) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    res.json({ complaint: updated });
  });

  router.post('/admin/safety-scan', requireAuth, requireRole('ADMIN'), async (_req: AuthenticatedRequest, res: Response) => {
    const scan = await runFoodSafetyScan();
    res.json({ scan });
  });

  router.post('/admin/reset-demo', requireAuth, requireRole('ADMIN'), async (_req: AuthenticatedRequest, res: Response) => {
    await store.mutate((draft) => {
      const preservedAdminConfig = draft.adminConfig;
      const preservedAdminUsers = draft.users.filter((u) => u.role === 'ADMIN');
      const fresh = buildInitialDemoState();
      draft.users = [...preservedAdminUsers, ...fresh.users];
      draft.donations = fresh.donations;
      draft.requests = fresh.requests;
      draft.allocations = fresh.allocations;
      draft.deliveries = fresh.deliveries;
      draft.notifications = fresh.notifications;
      draft.complaints = fresh.complaints;
      draft.adminConfig = { ...preservedAdminConfig, lastSafetyScanAt: new Date().toISOString() };
    });
    res.json({ ok: true });
  });

  return router;
}
