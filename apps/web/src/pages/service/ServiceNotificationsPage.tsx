import type {
  NotificationCategory,
  NotificationStatus,
  NotificationType,
  PlatformNotification,
} from '@flower-platform/api-client';
import type React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Bell,
  CheckCheck,
  Eye,
  Mail,
  MoreHorizontal,
  Search,
  Settings,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { ServicePagination } from '../../components/service/ServicePagination';
import { refreshNotifications } from '../../components/notifications/NotificationBell';
import {
  notificationCategoryMeta,
  notificationTypeMeta,
  relativeTime,
} from '../../components/notifications/notification-helpers';
import { apiClient } from '../../lib/api-client';

const NOTIFICATIONS_PAGE_SIZE = 20;
const tabs: Array<{ label: string; status: NotificationStatus }> = [
  { label: 'Barchasi', status: 'all' },
  { label: "O'qilmagan", status: 'unread' },
  { label: 'Muhim', status: 'important' },
  { label: 'Arxivlangan', status: 'archived' },
];
const typeOptions: Array<{ label: string; value: NotificationType | '' }> = [
  { label: 'Barcha turlar', value: '' },
  { label: 'Info', value: 'INFO' },
  { label: 'Success', value: 'SUCCESS' },
  { label: 'Warning', value: 'WARNING' },
  { label: 'Error', value: 'ERROR' },
  { label: 'Security', value: 'SECURITY' },
];
const categoryOptions: Array<{ label: string; value: NotificationCategory | '' }> = [
  { label: 'Barcha kategoriyalar', value: '' },
  { label: "Do'kon", value: 'SHOP' },
  { label: 'Obuna', value: 'SUBSCRIPTION' },
  { label: 'Xavfsizlik', value: 'SECURITY' },
  { label: 'Tizim', value: 'SYSTEM' },
  { label: 'User', value: 'USER' },
];

export function ServiceNotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchValue, setSearchValue] = useState(searchParams.get('q') ?? '');
  const [deleteTarget, setDeleteTarget] = useState<PlatformNotification | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const page = getPage(searchParams);
  const status = getStatus(searchParams);
  const type = getType(searchParams);
  const category = getCategory(searchParams);
  const q = searchParams.get('q') ?? '';

  const listQuery = useQuery({
    queryKey: ['notifications-list', { page, status, type, category, q }],
    queryFn: () =>
      apiClient.notifications.list({
        page,
        limit: NOTIFICATIONS_PAGE_SIZE,
        status,
        type,
        category,
        q: q || undefined,
      }),
    retry: false,
  });
  const markAllReadMutation = useMutation({
    mutationFn: () => apiClient.notifications.markAllRead(),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.markRead(id),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const markUnreadMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.markUnread(id),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const importantMutation = useMutation({
    mutationFn: ({ id, isImportant }: { id: string; isImportant: boolean }) =>
      apiClient.notifications.setImportant(id, isImportant),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.archive(id),
    onSuccess: () => refreshNotifications(queryClient),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.delete(id),
    onSuccess: () => {
      setDeleteTarget(null);
      refreshNotifications(queryClient);
    },
  });
  const clearMutation = useMutation({
    mutationFn: () => apiClient.notifications.clear(),
    onSuccess: () => {
      setClearConfirmOpen(false);
      refreshNotifications(queryClient);
    },
  });

  useEffect(() => {
    setSearchValue(q);
  }, [q]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const nextQuery = searchValue.trim();

      if (nextQuery === q) return;

      const next = new URLSearchParams(searchParams);
      if (nextQuery) next.set('q', nextQuery);
      else next.delete('q');
      next.set('page', '1');
      setSearchParams(next);
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [q, searchParams, searchValue, setSearchParams]);

  const notifications = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination ?? {
    page,
    limit: NOTIFICATIONS_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  };

  function setParam(key: 'status' | 'type' | 'category', value: string) {
    const next = new URLSearchParams(searchParams);
    if (key === 'status' && value === 'all') next.delete(key);
    else if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  }

  function setPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  }

  function openNotification(notification: PlatformNotification) {
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }

    navigate(notification.actionUrl ?? `/service/notifications`);
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-6.5rem)] max-w-7xl flex-col gap-5">
      <section className="shrink-0 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Bildirishnomalar</h2>
          <p className="mt-1 text-sm text-ink-500">
            Service Panel hodisalari, ogohlantirishlar va tizim xabarlari.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-ink-200 bg-[#dfe8df] px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            to="/service/notifications/settings"
          >
            <Settings aria-hidden="true" size={16} />
            Sozlamalar
          </Link>
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-ink-200 bg-[#dfe8df] px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
            disabled={markAllReadMutation.isPending}
            onClick={() => markAllReadMutation.mutate()}
            type="button"
          >
            <CheckCheck aria-hidden="true" size={16} />
            Barchasini o'qilgan qilish
          </button>
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
            disabled={pagination.total === 0}
            onClick={() => setClearConfirmOpen(true)}
            type="button"
          >
            <Trash2 aria-hidden="true" size={16} />
            Tozalash
          </button>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="shrink-0 border-b border-ink-200 p-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                className={`h-9 rounded-md px-3 text-sm font-semibold ${
                  status === tab.status
                    ? 'bg-brand-700 text-white'
                    : 'bg-[#cbd9ce] text-ink-600 hover:text-ink-950'
                }`}
                key={tab.status}
                onClick={() => setParam('status', tab.status)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative block w-full max-w-md">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
                size={17}
              />
              <span className="sr-only">Qidirish</span>
              <input
                className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 pl-10 pr-3 text-sm outline-none focus:border-brand-600 focus:bg-[#f8faf7] focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Qidirish..."
                type="search"
                value={searchValue}
              />
            </label>
            <select
              className="h-10 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              onChange={(event) => setParam('type', event.target.value)}
              value={type ?? ''}
            >
              {typeOptions.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              onChange={(event) => setParam('category', event.target.value)}
              value={category ?? ''}
            >
              {categoryOptions.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-hidden">
          {listQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  className="h-24 animate-pulse rounded-md border border-ink-200 bg-[#cbd9ce]"
                  key={index}
                />
              ))}
            </div>
          ) : null}

          {listQuery.isError ? (
            <div className="rounded-md border border-petal-100 bg-petal-50 p-4 text-sm text-petal-700">
              Bildirishnomalarni yuklab bo'lmadi.
              <button
                className="ml-2 font-semibold"
                onClick={() => void listQuery.refetch()}
                type="button"
              >
                Qayta urinish
              </button>
            </div>
          ) : null}

          {!listQuery.isLoading && !listQuery.isError && notifications.length === 0 ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-md bg-[#cbd9ce] text-ink-500">
                <Bell aria-hidden="true" size={22} />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-950">Bildirishnomalar yo'q.</p>
              <p className="mt-1 text-sm text-ink-500">Yangi hodisalar shu yerda ko'rinadi.</p>
            </div>
          ) : null}

          <div className="space-y-3">
            {notifications.map((notification) => (
              <NotificationRow
                key={notification.id}
                notification={notification}
                onArchive={() => archiveMutation.mutate(notification.id)}
                onDelete={() => setDeleteTarget(notification)}
                onImportant={() =>
                  importantMutation.mutate({
                    id: notification.id,
                    isImportant: !notification.isImportant,
                  })
                }
                onMarkRead={() => markReadMutation.mutate(notification.id)}
                onMarkUnread={() => markUnreadMutation.mutate(notification.id)}
                onOpen={() => openNotification(notification)}
              />
            ))}
          </div>
        </div>

        {!listQuery.isLoading && !listQuery.isError ? (
          <ServicePagination
            onPageChange={setPage}
            page={pagination.page}
            pageSize={NOTIFICATIONS_PAGE_SIZE}
            totalItems={pagination.total}
          />
        ) : null}
      </section>

      <ServiceConfirmModal
        confirmLabel="O'chirish"
        message="Ushbu bildirishnomani o'chirmoqchimisiz?"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        open={Boolean(deleteTarget)}
        pending={deleteMutation.isPending}
        title="Bildirishnomani o'chirish"
        tone="danger"
      />
      <ServiceConfirmModal
        confirmLabel="Tozalash"
        message="Barcha bildirishnomalaringiz o'chiriladi. Davom etasizmi?"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={() => clearMutation.mutate()}
        open={clearConfirmOpen}
        pending={clearMutation.isPending}
        title="Bildirishnomalarni tozalash"
        tone="danger"
      />
    </div>
  );
}

function NotificationRow({
  notification,
  onOpen,
  onMarkRead,
  onMarkUnread,
  onImportant,
  onArchive,
  onDelete,
}: {
  notification: PlatformNotification;
  onOpen: () => void;
  onMarkRead: () => void;
  onMarkUnread: () => void;
  onImportant: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const typeMeta = notificationTypeMeta(notification.type);
  const categoryMeta = notificationCategoryMeta(notification.category);
  const TypeIcon = typeMeta.Icon;
  const CategoryIcon = categoryMeta.Icon;

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <article
      className={`rounded-md border border-l-4 ${typeMeta.accent} border-ink-200 p-4 shadow-sm ${
        notification.isRead ? 'bg-[#f8faf7]' : 'bg-[#eef6ff]'
      }`}
    >
      <div className="flex gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${typeMeta.icon}`}>
          <TypeIcon aria-hidden="true" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {!notification.isRead ? (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-500" />
                ) : null}
                <h3 className="truncate text-sm font-semibold text-ink-950">
                  {notification.title}
                </h3>
                {notification.isImportant ? (
                  <Star aria-label="Muhim" className="shrink-0 fill-sun-600 text-sun-600" size={15} />
                ) : null}
              </div>
              <p className="mt-1 text-sm text-ink-600">{notification.message}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {notification.actionUrl ? (
                <button
                  className={`inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-semibold ${typeMeta.text} hover:bg-ink-50`}
                  onClick={onOpen}
                  type="button"
                >
                  <Eye aria-hidden="true" size={15} />
                  {notification.actionLabel ?? "Ko'rish"}
                </button>
              ) : null}
              <div className="relative" ref={rootRef}>
                <button
                  aria-expanded={menuOpen}
                  aria-label="Bildirishnoma amallari"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50"
                  onClick={() => setMenuOpen((current) => !current)}
                  type="button"
                >
                  <MoreHorizontal aria-hidden="true" size={17} />
                </button>
                {menuOpen ? (
                  <div className="absolute right-0 top-10 z-20 w-60 rounded-md border border-ink-200 bg-[#f8faf7] p-1 text-sm shadow-lg">
                    <MenuButton icon={<Eye size={15} />} label="Ko'rish" onClick={onOpen} />
                    {notification.isRead ? (
                      <MenuButton
                        icon={<Mail size={15} />}
                        label="O'qilmagan deb belgilash"
                        onClick={onMarkUnread}
                      />
                    ) : (
                      <MenuButton
                        icon={<CheckCheck size={15} />}
                        label="O'qildi deb belgilash"
                        onClick={onMarkRead}
                      />
                    )}
                    <MenuButton
                      icon={<Star size={15} />}
                      label={notification.isImportant ? 'Muhimdan olib tashlash' : "Muhimga qo'shish"}
                      onClick={onImportant}
                    />
                    {!notification.isArchived ? (
                      <MenuButton icon={<Archive size={15} />} label="Arxivlash" onClick={onArchive} />
                    ) : null}
                    <MenuButton danger icon={<Trash2 size={15} />} label="O'chirish" onClick={onDelete} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-500">
            <span title={new Date(notification.createdAt).toLocaleString('uz-UZ')}>
              {relativeTime(notification.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <CategoryIcon aria-hidden="true" size={13} />
              {categoryMeta.label}
            </span>
            <span>{typeMeta.label}</span>
            {notification.shop ? <span>{notification.shop.name}</span> : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function MenuButton({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left font-medium ${
        danger ? 'text-petal-700 hover:bg-petal-50' : 'text-ink-700 hover:bg-ink-50'
      }`}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function getPage(searchParams: URLSearchParams) {
  const value = Number(searchParams.get('page') ?? '1');
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
}

function getStatus(searchParams: URLSearchParams): NotificationStatus {
  const value = searchParams.get('status');
  return value === 'unread' || value === 'read' || value === 'important' || value === 'archived'
    ? value
    : 'all';
}

function getType(searchParams: URLSearchParams): NotificationType | undefined {
  const value = searchParams.get('type');
  return value === 'INFO' ||
    value === 'SUCCESS' ||
    value === 'WARNING' ||
    value === 'ERROR' ||
    value === 'SECURITY'
    ? value
    : undefined;
}

function getCategory(searchParams: URLSearchParams): NotificationCategory | undefined {
  const value = searchParams.get('category');

  if (
    value === 'SHOP' ||
    value === 'SUBSCRIPTION' ||
    value === 'SECURITY' ||
    value === 'SYSTEM' ||
    value === 'USER' ||
    value === 'PAYMENT'
  ) {
    return value;
  }

  return undefined;
}
