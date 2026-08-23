import type { NotificationType } from '@flower-platform/api-client';
import type React from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { notificationTypeMeta } from './notification-helpers';

type ToastInput = {
  title: string;
  message?: string;
  actionLabel?: string;
  actionUrl?: string;
  durationMs?: number;
};

type ToastItem = ToastInput & {
  id: string;
  type: NotificationType;
};

type ToastApi = {
  info: (input: ToastInput) => void;
  success: (input: ToastInput) => void;
  warning: (input: ToastInput) => void;
  error: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastApi | null>(null);
const maxVisibleToasts = 4;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef(new Map<string, number>());

  const remove = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (type: NotificationType, input: ToastInput) => {
      const id = crypto.randomUUID();
      const toast = { ...input, id, type };
      setToasts((current) => [toast, ...current].slice(0, maxVisibleToasts));

      const duration = input.durationMs ?? defaultDuration(type);
      if (duration > 0) {
        const timer = window.setTimeout(() => remove(id), duration);
        timersRef.current.set(id, timer);
      }
    },
    [remove],
  );

  const api = useMemo<ToastApi>(
    () => ({
      info: (input) => push('INFO', input),
      success: (input) => push('SUCCESS', input),
      warning: (input) => push('WARNING', input),
      error: (input) => push('ERROR', input),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-3 sm:right-6 sm:top-6">
        {toasts.map((toast) => (
          <ToastCard key={toast.id} onClose={() => remove(toast.id)} toast={toast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }

  return context;
}

function ToastCard({ toast, onClose }: { toast: ToastItem; onClose: () => void }) {
  const meta = notificationTypeMeta(toast.type);
  const Icon = meta.Icon;

  return (
    <section
      aria-live={toast.type === 'ERROR' || toast.type === 'WARNING' ? 'assertive' : 'polite'}
      className={`pointer-events-auto rounded-md border border-ink-200 border-l-4 ${meta.accent} bg-[#f8faf7] p-3 shadow-xl`}
      role={toast.type === 'ERROR' ? 'alert' : 'status'}
    >
      <div className="flex gap-3">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${meta.icon}`}>
          <Icon aria-hidden="true" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-950">{toast.title}</p>
          {toast.message ? <p className="mt-1 text-sm text-ink-600">{toast.message}</p> : null}
          {toast.actionUrl ? (
            <button
              className={`mt-2 text-sm font-semibold ${meta.text}`}
              onClick={() => window.location.assign(toast.actionUrl as string)}
              type="button"
            >
              {toast.actionLabel ?? "Ko'rish"}
            </button>
          ) : null}
        </div>
        <button
          aria-label="Toastni yopish"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-500 hover:bg-ink-100 hover:text-ink-950"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
    </section>
  );
}

function defaultDuration(type: NotificationType) {
  if (type === 'ERROR') return 8000;
  if (type === 'WARNING') return 7000;
  return 4500;
}
