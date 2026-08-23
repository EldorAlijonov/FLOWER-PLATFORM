import { Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../notifications/ToastProvider';

type CopyButtonProps = {
  text: string;
  label?: string;
  successMessage?: string;
  className?: string;
};

export function CopyButton({
  text,
  label = 'Nusxalash',
  successMessage = "Ma'lumot nusxalandi.",
  className,
}: CopyButtonProps) {
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'copying' | 'copied'>('idle');

  async function copy() {
    setState('copying');

    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      toast.success({ title: 'Nusxalandi', message: successMessage });
      window.setTimeout(() => setState('idle'), 1600);
    } catch {
      setState('idle');
      toast.error({
        title: 'Nusxa olinmadi',
        message: "Clipboardga yozib bo'lmadi. Browser ruxsatlarini tekshiring.",
      });
    }
  }

  return (
    <button
      className={
        className ??
        'inline-flex h-10 items-center gap-2 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:cursor-wait disabled:opacity-70'
      }
      disabled={state === 'copying'}
      onClick={() => void copy()}
      type="button"
    >
      {state === 'copied' ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
      {state === 'copying' ? 'Nusxalanmoqda...' : state === 'copied' ? 'Nusxalandi' : label}
    </button>
  );
}
