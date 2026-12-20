import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ImageOff,
  Info,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { DonationStatus, SafetyStatus, DeliveryStatus, AllocationStatus } from '../../types';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-5 py-2.5 text-sm min-h-[44px]',
  };
  const variants = {
    primary: 'bg-[#15803D] text-white hover:bg-[#166534]',
    secondary: 'bg-[#F59E0B] text-[#1E293B] hover:bg-[#D97706] hover:text-white',
    outline: 'bg-white text-[#1E293B] border border-slate-300 hover:bg-[#F8FAFC] hover:border-slate-400',
    ghost: 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
    danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  };
  return <button type={type} className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />;
}

export function StatCard({
  label,
  value,
  subtext,
  accent,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  accent?: 'green' | 'amber' | 'red' | 'slate';
}) {
  const valueColors = {
    green: 'text-[#15803D]',
    amber: 'text-[#B45309]',
    red: 'text-red-700',
    slate: 'text-[#1E293B]',
  };
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className={`text-2xl font-bold tracking-tight tabular-nums font-display ${valueColors[accent || 'slate']}`}>
        {value}
      </span>
      {subtext && <span className="text-xs text-slate-500 leading-relaxed">{subtext}</span>}
    </div>
  );
}

/**
 * Unboxed semantic text status indicators (zero-pill discipline).
 * Color is always paired with an explicit text label and icon for accessibility.
 */
export function DonationStatusLabel({ status }: { status: DonationStatus }) {
  const map: Record<DonationStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
    AVAILABLE: { label: 'Available', color: 'text-[#15803D]', Icon: CheckCircle2 },
    PARTIALLY_ALLOCATED: { label: 'Partially allocated', color: 'text-[#B45309]', Icon: Clock },
    FULLY_ALLOCATED: { label: 'Fully allocated', color: 'text-sky-700', Icon: Info },
    COMPLETED: { label: 'Completed', color: 'text-[#15803D]', Icon: CheckCircle2 },
    CANCELLED: { label: 'Cancelled', color: 'text-slate-500', Icon: XCircle },
    EXPIRED: { label: 'Expired', color: 'text-red-700', Icon: ShieldAlert },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <cfg.Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SafetyStatusLabel({ status }: { status: SafetyStatus }) {
  const map: Record<SafetyStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
    SAFE: { label: 'Within safe window', color: 'text-[#15803D]', Icon: CheckCircle2 },
    APPROACHING_DEADLINE: { label: 'Deadline < 90m', color: 'text-[#B45309]', Icon: AlertTriangle },
    CRITICAL: { label: 'Critical < 30m', color: 'text-red-700', Icon: ShieldAlert },
    EXPIRED: { label: 'Expired (locked)', color: 'text-red-700', Icon: XCircle },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <cfg.Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function AllocationStatusLabel({ status }: { status: AllocationStatus }) {
  const map: Record<AllocationStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
    PENDING: { label: 'Pending confirmation', color: 'text-[#B45309]', Icon: Clock },
    ACCEPTED: { label: 'Accepted', color: 'text-[#15803D]', Icon: CheckCircle2 },
    REJECTED: { label: 'Rejected', color: 'text-red-700', Icon: XCircle },
    CANCELLED: { label: 'Cancelled', color: 'text-slate-500', Icon: XCircle },
    COMPLETED: { label: 'Completed', color: 'text-[#15803D]', Icon: CheckCircle2 },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <cfg.Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function DeliveryStatusLabel({ status }: { status: DeliveryStatus }) {
  const map: Record<DeliveryStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
    AVAILABLE: { label: 'Awaiting volunteer', color: 'text-[#B45309]', Icon: Clock },
    ACCEPTED: { label: 'Volunteer assigned', color: 'text-sky-700', Icon: Info },
    PICKED_UP: { label: 'Picked up', color: 'text-[#B45309]', Icon: Clock },
    DELIVERED: { label: 'Delivered (awaiting NGO)', color: 'text-[#15803D]', Icon: CheckCircle2 },
    CONFIRMED: { label: 'Receipt verified', color: 'text-[#15803D]', Icon: CheckCircle2 },
    CANCELLED: { label: 'Cancelled', color: 'text-slate-500', Icon: XCircle },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <cfg.Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`bg-white border border-slate-200 rounded-xl shadow-xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-[#1E293B]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 leading-relaxed mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
          {busy ? 'Processing…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-slate-300 rounded-xl bg-[#F8FAFC] px-6 py-12 flex flex-col items-center text-center gap-3">
      <div className="text-slate-400">{icon}</div>
      <h4 className="text-base font-semibold text-[#1E293B]">{title}</h4>
      <p className="text-sm text-slate-500 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-[#F0FDF4] border border-emerald-100 flex flex-col items-center justify-center text-[#15803D]/70 p-4 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 mb-1.5" />
        {fallbackTitle && <span className="text-xs font-medium text-slate-600 line-clamp-2">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const styles =
          t.type === 'success'
            ? 'bg-white border-emerald-200 text-[#14532D]'
            : t.type === 'error'
              ? 'bg-white border-red-200 text-red-800'
              : 'bg-white border-slate-200 text-slate-800';
        const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertTriangle : Info;
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto border rounded-lg shadow-lg px-4 py-3 flex items-start gap-2.5 text-sm ${styles}`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
