import type { NotificationStatus, PlatformNotification } from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../../lib/api-client';
import { notificationTypeMeta, relativeTime } from './notification-helpers';

const dropdownTabs: Array<{ label: string; status: NotificationStatus }> = [
  { label: 'Barchasi', status: 'all' },
  { label: "O'qilmagan", status: 'unread' },
  { label: 'Muhim', status: 'important' },
];

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<NotificationStatus>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => apiClient.notifications.unreadCount(),
    refetchInterval: 15000,
  });
  const listQuery = useQuery({
    queryKey: ['notifications-dropdown', status],
    queryFn: () => apiClient.notifications.list({ page: 1, limit: 5, status }),
    enabled: open,
    retry: false,
  });
  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.markRead(id),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const markAllReadMutation = useMutation({
    mutationFn: () => apiClient.notifications.markAllRead(),
    onSuccess: () => refreshNotifications(queryClient),
  });

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const unreadCount = countQuery.data?.count ?? 0;
  const items = listQuery.data?.items ?? [];

  function openNotification(notification: PlatformNotification) {
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }

    setOpen(false);
    navigate(notification.actionUrl ?? '/service/notifications');
  }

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
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-petal-600 px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <section className="absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-[430px] rounded-md border border-ink-200 bg-[#f8faf7] shadow-xl sm:w-[430px]">
          <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-950">Bildirishnomalar</h2>
              <p className="text-xs text-ink-500">{unreadCount} ta o'qilmagan</p>
            </div>
            <button
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => markAllReadMutation.mutate()}
              type="button"
            >
              <CheckCheck aria-hidden="true" size={14} />
              Hammasi
            </button>
          </div>

          <div className="flex gap-2 px-4 py-3">
            {dropdownTabs.map((tab) => (
              <button
                className={`h-8 rounded-md px-3 text-xs font-semibold ${
                  status === tab.status
                    ? 'bg-brand-700 text-white'
                    : 'bg-[#dfe8df] text-ink-600 hover:text-ink-950'
                }`}
                key={tab.status}
                onClick={() => setStatus(tab.status)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-[360px] overflow-y-auto px-2 pb-2 scrollbar-hidden">
            {listQuery.isLoading ? (
              <p className="px-2 py-6 text-center text-sm text-ink-500">Yuklanmoqda...</p>
            ) : null}
            {listQuery.isError ? (
              <p className="mx-2 rounded-md border border-petal-100 bg-petal-50 px-3 py-2 text-sm text-petal-700">
                Bildirishnomalarni yuklab bo'lmadi.
              </p>
            ) : null}
            {!listQuery.isLoading && !listQuery.isError && items.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-ink-500">
                Bildirishnomalar yo'q.
              </p>
            ) : null}
            {items.map((notification) => (
              <DropdownNotification
                key={notification.id}
                notification={notification}
                onOpen={() => openNotification(notification)}
              />
            ))}
          </div>

          <Link
            className="flex items-center justify-center gap-2 border-t border-ink-200 px-4 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            onClick={() => setOpen(false)}
            to="/service/notifications"
          >
            Barcha bildirishnomalarni ko'rish
            <ExternalLink aria-hidden="true" size={14} />
          </Link>
        </section>
      ) : null}
    </div>
  );
}

function DropdownNotification({
  notification,
  onOpen,
}: {
  notification: PlatformNotification;
  onOpen: () => void;
}) {
  const meta = notificationTypeMeta(notification.type);
  const Icon = meta.Icon;

  return (
    <article
      className={`mb-2 rounded-md border border-l-4 ${meta.accent} border-ink-200 p-3 ${
        notification.isRead ? 'bg-[#f8faf7]' : 'bg-[#eef6ff]'
      }`}
    >
      <div className="flex gap-3">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${meta.icon}`}>
          <Icon aria-hidden="true" size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            {!notification.isRead ? (
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />
            ) : null}
            <p className="line-clamp-1 text-sm font-semibold text-ink-950">
              {notification.title}
            </p>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-ink-600">{notification.message}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-ink-500" title={new Date(notification.createdAt).toLocaleString('uz-UZ')}>
              {relativeTime(notification.createdAt)}
            </span>
            <button
              className={`text-xs font-semibold ${meta.text}`}
              onClick={onOpen}
              type="button"
            >
              {notification.actionLabel ?? "Ko'rish"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function refreshNotifications(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
  void queryClient.invalidateQueries({ queryKey: ['notifications-dropdown'] });
  void queryClient.invalidateQueries({ queryKey: ['notifications-list'] });
  void queryClient.invalidateQueries({ queryKey: ['notifications-preferences'] });
}
