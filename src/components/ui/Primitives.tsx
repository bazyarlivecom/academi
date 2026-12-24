import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { toPersianDigits } from '../../lib/shamsi';

// ---------- Error Boundary ----------

interface EBState {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  EBState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error): EBState {
    return { hasError: true, errorMsg: error.message };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'خطای غیرمنتظره‌ای در ارتباط با سامانه رخ داد.';
      try {
        const parsed = JSON.parse(this.state.errorMsg);
        if (parsed?.error?.includes('Quota exceeded')) {
          friendly = 'سهمیه روزانه پایگاه داده ابری به پایان رسیده است. لطفاً فردا دوباره تلاش کنید.';
        } else if (parsed?.error?.includes('Missing or insufficient permissions')) {
          friendly = 'دسترسی شما برای انجام این عملیات کافی نیست.';
        }
      } catch {
        // leave default
      }
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-red-50 flex items-center justify-center text-[#DC2626] mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A] mb-2">
              اختلال در بارگذاری صفحه
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed mb-6">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#152B47] transition-colors whitespace-nowrap"
            >
              بارگذاری مجدد سامانه
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ---------- Toasts ----------

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 bg-white border border-[#E2E8F0] rounded-lg px-4 py-3 shadow-sm text-sm text-[#0F172A] transition-all"
          >
            {t.kind === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            )}
            {t.kind === 'error' && (
              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            {t.kind === 'info' && (
              <Info className="w-4 h-4 text-[#2563EB] shrink-0" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-[#64748B] hover:text-[#0F172A] shrink-0"
              aria-label="بستن اعلان"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

// ---------- Modal ----------

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`bg-white border border-[#E2E8F0] rounded-xl w-full ${maxWidth} my-8 overflow-hidden shadow-lg`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
            {subtitle && (
              <p className="text-xs text-[#64748B] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors shrink-0"
            aria-label="بستن پنجره"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// ---------- Confirm Dialog ----------

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'تایید و ادامه',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4 no-print"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md p-6 shadow-lg">
        <h3 className="text-base font-semibold text-[#0F172A] mb-2">{title}</h3>
        <p className="text-sm text-[#64748B] leading-relaxed mb-6">{message}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium text-[#475569] bg-white border border-[#E2E8F0] rounded-lg hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 ${
              danger
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#1E3A5F] hover:bg-[#152B47]'
            }`}
          >
            {busy ? 'در حال انجام...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Stat Display (Flat Single-Level) ----------

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-2">
      <span className="text-xs font-medium text-[#64748B]">{label}</span>
      <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
        {typeof value === 'number' ? toPersianDigits(value) : value}
      </span>
      {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
    </div>
  );
}

// ---------- Unboxed Semantic Status Text (Zero-Pill Discipline) ----------

export function StatusText({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
  const colorMap = {
    success: 'text-[#15803D]',
    warning: 'text-[#B45309]',
    danger: 'text-[#B91C1C]',
    info: 'text-[#1D4ED8]',
    neutral: 'text-[#475569]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorMap[tone]}`}>
      {tone === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
      {tone === 'warning' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
      {tone === 'danger' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
      {tone === 'info' && <Info className="w-3.5 h-3.5 shrink-0" />}
      {label}
    </span>
  );
}

// ---------- Search Input ----------

export function SearchInput({
  value,
  onChange,
  placeholder = 'جستجو...',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative flex-1 max-w-sm">
      <Search className="w-4 h-4 text-[#64748B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 pr-9 pl-3 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-colors"
      />
    </div>
  );
}

// ---------- Segmented Filter Tabs (Interactive Buttons) ----------

export function FilterTabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: { key: T; label: string; count?: number }[];
  active: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto max-w-full">
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              isActive
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {item.label}
            {typeof item.count === 'number' && (
              <span className="mr-1.5 text-[11px] text-[#64748B] tabular-nums">
                ({toPersianDigits(item.count)})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Empty State ----------

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl py-14 px-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#0F172A] mb-1.5">{title}</h3>
      <p className="text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-5 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#152B47] transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ---------- Skeleton Table ----------

export function SkeletonTable({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden animate-pulse">
      <div className="h-11 bg-[#F8FAFC] border-b border-[#E2E8F0]" />
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="flex items-center gap-4 px-5 h-12 border-b border-[#F1F5F9] last:border-b-0"
        >
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div key={cIdx} className="h-3.5 bg-[#E2E8F0] rounded flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
