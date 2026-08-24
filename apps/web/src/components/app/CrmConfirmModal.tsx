import { AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

type CrmConfirmModalProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function CrmConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  pending = false,
  onConfirm,
  onCancel,
}: CrmConfirmModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
      if (event.key === 'Enter') onConfirm();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, onConfirm, open]);

  if (!open) return null;

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Bekor qilish" className="absolute inset-0 bg-ink-950/45" onClick={onCancel} type="button" />
      <section className="relative w-full max-w-md rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sun-50 text-sun-700">
            <AlertTriangle aria-hidden="true" size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink-950">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">{message}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            disabled={pending}
            onClick={onCancel}
            type="button"
          >
            Bekor qilish
          </button>
          <button
            className="h-10 rounded-md bg-sun-600 px-4 text-sm font-semibold text-white hover:bg-sun-700 disabled:cursor-not-allowed disabled:opacity-70"
            disabled={pending}
            onClick={onConfirm}
            type="button"
          >
            {pending ? 'Bajarilmoqda...' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
