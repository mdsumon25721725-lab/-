import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/marketplace';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 4200);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const icon =
    toast.tone === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
    ) : toast.tone === 'error' ? (
      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
    ) : (
      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
    );

  const ringClass =
    toast.tone === 'success'
      ? 'border-emerald-200 bg-white'
      : toast.tone === 'error'
        ? 'border-red-200 bg-white'
        : 'border-blue-200 bg-white';

  return (
    <div
      className={`pointer-events-auto animate-kp-in flex items-start gap-3 rounded-lg border px-4 py-3 shadow-sm ${ringClass}`}
      role="status"
    >
      {icon}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900 leading-snug">{toast.title}</p>
        {toast.detail && (
          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{toast.detail}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 shrink-0"
        aria-label="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
