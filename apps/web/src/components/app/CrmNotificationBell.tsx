import { useQuery } from '@tanstack/react-query';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../lib/api-client';

export function CrmNotificationBell() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const countQuery = useQuery({
    queryKey: ['crm-notifications-unread-count'],
    queryFn: () => apiClient.crmAdmin.unreadNotifications(),
    refetchInterval: 15000,
  });
  const listQuery = useQuery({
    queryKey: ['crm-notifications-dropdown'],
    queryFn: () => apiClient.crmAdmin.listNotifications(),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;

    function closeOnOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOnOutside);
    return () => document.removeEventListener('mousedown', closeOnOutside);
  }, [open]);

  const count = countQuery.data?.count ?? 0;

  return (
    <div className="relative" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-label="Bildirishnomalar"
        className="relative flex h-10 w-10 items-center justify-center rounded-md border border-ink-200 text-ink-700 hover:bg-[#cbd9ce]"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <Bell aria-hidden="true" size={18} />
        {count > 0 ? (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-petal-600 px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-white">
            {count > 99 ? '99+' : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <section className="absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-[390px] rounded-md border border-ink-200 bg-[#f8faf7] shadow-xl sm:w-[390px]">
          <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-950">Bildirishnomalar</h2>
              <p className="text-xs text-ink-500">{count} ta o'qilmagan</p>
            </div>
            <CheckCheck aria-hidden="true" className="text-brand-700" size={18} />
          </div>
          <div className="max-h-[300px] overflow-y-auto px-3 py-4 scrollbar-hidden">
            {listQuery.isLoading ? (
              <p className="text-center text-sm text-ink-500">Yuklanmoqda...</p>
            ) : null}
            {!listQuery.isLoading && (listQuery.data?.items.length ?? 0) === 0 ? (
              <div className="rounded-md border border-dashed border-ink-200 bg-[#eef3ed] px-4 py-6 text-center">
                <p className="text-sm font-semibold text-ink-700">Yangi bildirishnoma yo'q</p>
                <p className="mt-1 text-xs text-ink-500">
                  Shop eventlar ulanganida ular shu yerda ko'rinadi.
                </p>
              </div>
            ) : null}
          </div>
          <Link
            className="flex items-center justify-center gap-2 border-t border-ink-200 px-4 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            onClick={() => setOpen(false)}
            to="/app/notifications"
          >
            Notification Center
            <ExternalLink aria-hidden="true" size={14} />
          </Link>
        </section>
      ) : null}
    </div>
  );
}
