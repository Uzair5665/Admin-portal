import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Printer,
  X,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_SCHOOL_LOGO, OFFICIAL_SCHOOL_NAME } from '../../utils/exportPrint';

export const SchoolLogo: React.FC<{ className?: string; imgClassName?: string }> = ({
  className = '',
  imgClassName = 'h-10 w-auto object-contain',
}) => {
  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${className}`}>
      <img
        src={OFFICIAL_SCHOOL_LOGO}
        alt={`${OFFICIAL_SCHOOL_NAME} Official Logo`}
        className={imgClassName}
        referrerPolicy="no-referrer"
      />
    </div>
  );
};

export const StatusLabel: React.FC<{
  status: string;
}> = ({ status }) => {
  const s = status.toLowerCase();
  let color = 'text-slate-600 dark:text-slate-400';
  let Icon = Clock;

  if (['active', 'paid', 'present', 'published', 'promoted', 'pass', 'passed'].includes(s)) {
    color = 'text-emerald-700 dark:text-emerald-400';
    Icon = CheckCircle2;
  } else if (['left', 'left school', 'unpaid', 'overdue', 'absent', 'fail', 'failed', 'closed'].includes(s)) {
    color = 'text-red-700 dark:text-red-400';
    Icon = XCircle;
  } else if (['on leave', 'leave', 'late', 'partial', 'partially paid', 'pending', 'transferred', 'retained', 'upcoming', 'scheduled', 'ongoing'].includes(s)) {
    color = 'text-amber-700 dark:text-amber-400';
    Icon = AlertTriangle;
  } else if (['archived', 'unpublished', 'inactive'].includes(s)) {
    color = 'text-slate-600 dark:text-slate-400';
    Icon = s === 'inactive' ? Clock : Lock;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children }) => {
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
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[92dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = false }) => {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors ${
            danger ? 'bg-red-700 hover:bg-red-800' : 'bg-blue-900 hover:bg-blue-950'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

export const PrintPreviewModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, headerActions, children }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 print:static print:block print:bg-white print:p-0">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl print:max-h-none print:border-none print:shadow-none dark:border-slate-800 dark:bg-slate-900">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-950 sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              Print Document
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>

        <div className="overflow-y-auto bg-white p-4 text-slate-900 sm:p-8 print:overflow-visible print:p-0">
          {/* Official School Letterhead */}
          <div className="mb-6 flex flex-col justify-between gap-3 border-b-2 border-blue-800 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 sm:gap-4">
              <SchoolLogo imgClassName="h-12 w-auto object-contain sm:h-16" />
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-blue-900 sm:text-xl">{OFFICIAL_SCHOOL_NAME}</h1>
                <p className="text-[11px] text-slate-600 sm:text-xs">148-A Main Boulevard, Model Town Extension, Lahore · +92 42 3588 4410</p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold text-red-700 sm:text-sm">{title}</p>
              <p className="text-[11px] text-slate-500 tabular-nums sm:text-xs">Printed: {new Date().toLocaleDateString('en-US')}</p>
            </div>
          </div>
          <div className="overflow-x-auto">{children}</div>
        </div>
      </div>
    </div>
  );
};

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}> = ({ page, totalPages, totalItems, pageSize, onPageChange }) => {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
      <p className="tabular-nums">
        Showing <span className="font-semibold text-slate-900 dark:text-slate-200">{start}</span> to{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-200">{end}</span> of{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-200">{totalItems}</span> records
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <span className="px-2 font-medium tabular-nums">
          Page {page} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">{icon}</div>
    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ReadOnlyBanner: React.FC<{ sessionName: string; status: string }> = ({ sessionName, status }) => (
  <div className="mb-5 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 sm:items-center dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 sm:mt-0 dark:text-amber-400" />
    <p>
      <strong>Historical Session ({sessionName} — {status}):</strong> Previous academic records are preserved in read-only mode. Switch to the Active session in the top bar to add or update current records.
    </p>
  </div>
);
