import type { ListPlatformAuditQuery, PlatformAuditAction, PlatformAuditLog } from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock3, History, Search, Trash2 } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useToast } from '../../components/notifications/ToastProvider';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { ServicePagination } from '../../components/service/ServicePagination';
import { apiClient } from '../../lib/api-client';

const PAGE_SIZE = 20;
const auditActions: Array<{ label: string; value: PlatformAuditAction | '' }> = [
  { label: 'Barcha amallar', value: '' },
  { label: "Do'kon yaratildi", value: 'SHOP_CREATED' },
  { label: "Do'kon tahrirlandi", value: 'SHOP_UPDATED' },
  { label: "Do'kon bloklandi", value: 'SHOP_BLOCKED' },
  { label: "Do'kon faollashtirildi", value: 'SHOP_UNBLOCKED' },
  { label: "Do'kon arxivlandi", value: 'SHOP_ARCHIVED' },
  { label: "Do'kon arxivdan chiqarildi", value: 'SHOP_UNARCHIVED' },
  { label: 'Owner paroli reset qilindi', value: 'OWNER_PASSWORD_RESET' },
  { label: 'Shop sessiyalari bekor qilindi', value: 'SHOP_SESSIONS_REVOKED' },
  { label: 'Obuna yangilandi', value: 'SUBSCRIPTION_UPDATED' },
  { label: 'Platform login muvaffaqiyatli', value: 'PLATFORM_LOGIN_SUCCESS' },
  { label: 'Platform login xatosi', value: 'PLATFORM_LOGIN_FAILED' },
  { label: "Platform login o'zgartirildi", value: 'PLATFORM_LOGIN_CHANGED' },
  { label: "Platform paroli o'zgartirildi", value: 'PLATFORM_PASSWORD_CHANGED' },
  { label: 'Platform sessiyasi bekor qilindi', value: 'SESSION_REVOKED' },
];

type ConfirmAction = 'delete-selected' | 'clear-all' | null;

export function ServiceAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const page = getPage(searchParams);
  const action = getAction(searchParams);
  const sort = getSort(searchParams);
  const q = searchParams.get('q') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const [searchValue, setSearchValue] = useState(q);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const listQuery: ListPlatformAuditQuery = {
    page,
    limit: PAGE_SIZE,
    q: q || undefined,
    action,
    from: from || undefined,
    to: to || undefined,
    sort,
  };
  const auditQuery = useQuery({
    queryKey: ['platform-audit', listQuery],
    queryFn: () => apiClient.platformAudit.list(listQuery),
    placeholderData: (previousData) => previousData,
    retry: false,
  });
  const deleteSelectedMutation = useMutation({
    mutationFn: () => apiClient.platformAudit.deleteSelected(selectedIds),
    onSuccess: async (data) => {
      toast.success({ title: `${data.deleted} ta audit yozuvi o'chirildi.` });
      setSelectedIds([]);
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
      await queryClient.invalidateQueries({ queryKey: ['service-dashboard'] });
    },
    onError: () => toast.error({ title: "Audit yozuvlarini o'chirib bo'lmadi." }),
  });
  const clearMutation = useMutation({
    mutationFn: () => apiClient.platformAudit.clear(),
    onSuccess: async (data) => {
      toast.warning({ title: `${data.deleted} ta audit yozuvi tozalandi.` });
      setSelectedIds([]);
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
      await queryClient.invalidateQueries({ queryKey: ['service-dashboard'] });
    },
    onError: () => toast.error({ title: "Audit tarixini tozalab bo'lmadi." }),
  });

  useEffect(() => {
    setSearchValue(q);
  }, [q]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const nextQuery = searchValue.trim();
      if (nextQuery === q) return;
      updateParams(setSearchParams, searchParams, { q: nextQuery || null, page: '1' });
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [q, searchParams, searchValue, setSearchParams]);

  useEffect(() => {
    setSelectedIds([]);
  }, [page, q, action, from, to, sort]);

  const logs = auditQuery.data?.items ?? [];
  const pagination = auditQuery.data?.pagination ?? {
    page,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  };
  const allVisibleSelected = logs.length > 0 && logs.every((log) => selectedIds.includes(log.id));
  const hasFilters = Boolean(q || action || from || to || sort === 'oldest');
  const pending = deleteSelectedMutation.isPending || clearMutation.isPending;

  function setPage(nextPage: number) {
    updateParams(setSearchParams, searchParams, { page: String(nextPage) });
  }

  function setFilter(key: 'action' | 'from' | 'to' | 'sort', value: string) {
    updateParams(setSearchParams, searchParams, {
      [key]: value || null,
      page: '1',
    });
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds((current) => current.filter((id) => !logs.some((log) => log.id === id)));
      return;
    }

    setSelectedIds((current) => Array.from(new Set([...current, ...logs.map((log) => log.id)])));
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function confirmCurrentAction() {
    if (confirmAction === 'delete-selected') deleteSelectedMutation.mutate();
    if (confirmAction === 'clear-all') clearMutation.mutate();
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-6.5rem)] max-w-7xl flex-col gap-5 overflow-hidden">
      <section className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Faollik tarixi</h2>
          <p className="mt-1 text-sm text-ink-500">
            Platform amallari real audit jadvalidan ko'rsatiladi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmAction('delete-selected')}
            type="button"
          >
            <Trash2 aria-hidden="true" size={16} />
            Tanlanganlarni o'chirish
          </button>
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
            disabled={pagination.total === 0}
            onClick={() => setConfirmAction('clear-all')}
            type="button"
          >
            <Trash2 aria-hidden="true" size={16} />
            Tozalash
          </button>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="shrink-0 border-b border-ink-200 p-4">
          <div className="grid gap-3 xl:grid-cols-[minmax(18rem,1fr)_13rem_9rem_9rem_9rem] xl:items-end">
            <label className="relative block min-w-0">
              <span className="mb-2 block text-xs font-semibold uppercase text-ink-500">Qidirish</span>
              <Search aria-hidden="true" className="absolute left-3 top-[2.35rem] text-ink-500" size={17} />
              <input
                className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 pl-10 pr-3 text-sm outline-none focus:border-brand-600 focus:bg-[#f8faf7] focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Action, actor yoki do'kon bo'yicha..."
                type="search"
                value={searchValue}
              />
            </label>
            <SelectField label="Action" onChange={(value) => setFilter('action', value)} value={action ?? ''}>
              {auditActions.map((item) => (
                <option key={item.label} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectField>
            <DateField label="Dan" onChange={(value) => setFilter('from', value)} value={from} />
            <DateField label="Gacha" onChange={(value) => setFilter('to', value)} value={to} />
            <SelectField label="Tartib" onChange={(value) => setFilter('sort', value)} value={sort}>
              <option value="newest">Yangilari</option>
              <option value="oldest">Eskilari</option>
            </SelectField>
          </div>
        </div>

        <div className="scrollbar-hidden min-h-0 flex-1 overflow-auto">
          {auditQuery.isLoading && !auditQuery.data ? <AuditSkeleton /> : null}
          {auditQuery.isError ? <ErrorState onRetry={() => void auditQuery.refetch()} /> : null}
          {!auditQuery.isLoading && !auditQuery.isError && logs.length === 0 ? (
            <EmptyState hasFilters={hasFilters} />
          ) : null}
          {logs.length > 0 ? (
            <>
              <div className="hidden lg:block">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-ink-50 text-xs uppercase text-ink-500">
                    <tr>
                      <th className="w-12 px-4 py-3">
                        <input
                          aria-label="Barcha ko'rinadigan auditlarni tanlash"
                          checked={allVisibleSelected}
                          onChange={toggleAllVisible}
                          type="checkbox"
                        />
                      </th>
                      <th className="px-4 py-3 font-medium">Vaqt</th>
                      <th className="px-4 py-3 font-medium">Actor</th>
                      <th className="px-4 py-3 font-medium">Action</th>
                      <th className="px-4 py-3 font-medium">Shop</th>
                      <th className="px-4 py-3 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {logs.map((log) => (
                      <AuditTableRow
                        checked={selectedIds.includes(log.id)}
                        key={log.id}
                        log={log}
                        onToggle={() => toggleSelected(log.id)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 p-3 lg:hidden">
                {logs.map((log) => (
                  <AuditCard
                    checked={selectedIds.includes(log.id)}
                    key={log.id}
                    log={log}
                    onToggle={() => toggleSelected(log.id)}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>

        {!auditQuery.isError ? (
          <ServicePagination
            onPageChange={setPage}
            page={pagination.page}
            pageSize={pagination.limit}
            totalItems={pagination.total}
          />
        ) : null}
      </section>

      <ServiceConfirmModal
        confirmLabel={confirmAction === 'clear-all' ? 'Tozalash' : "O'chirish"}
        message={
          confirmAction === 'clear-all'
            ? "Barcha audit tarixi o'chiriladi. Bu amalni qaytarib bo'lmaydi."
            : `${selectedIds.length} ta audit yozuvini o'chirmoqchimisiz?`
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmCurrentAction}
        open={Boolean(confirmAction)}
        pending={pending}
        title={confirmAction === 'clear-all' ? 'Audit tarixini tozalash' : "Audit yozuvlarini o'chirish"}
        tone="danger"
      />
    </div>
  );
}

function AuditTableRow({
  log,
  checked,
  onToggle,
}: {
  log: PlatformAuditLog;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <tr className="transition hover:bg-[#f2f7f1]">
      <td className="px-4 py-4">
        <input aria-label={`${log.action} audit yozuvini tanlash`} checked={checked} onChange={onToggle} type="checkbox" />
      </td>
      <td className="whitespace-nowrap px-4 py-4 text-ink-600">{formatDateTime(log.createdAt)}</td>
      <td className="px-4 py-4 font-medium text-ink-700">{log.actor}</td>
      <td className="px-4 py-4">
        <ActionBadge action={log.action} />
      </td>
      <td className="px-4 py-4">
        {log.shop ? (
          <Link className="font-semibold text-brand-700 hover:text-brand-800" to={`/service/shops/${log.shop.id}`}>
            {log.shop.name}
          </Link>
        ) : (
          <span className="text-ink-500">-</span>
        )}
      </td>
      <td className="px-4 py-4 text-ink-600">{log.description}</td>
    </tr>
  );
}

function AuditCard({
  log,
  checked,
  onToggle,
}: {
  log: PlatformAuditLog;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <article className="rounded-md border border-ink-200 bg-[#d7e2d9] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <ActionBadge action={log.action} />
          <p className="mt-2 font-semibold text-ink-950">{log.description}</p>
        </div>
        <input aria-label={`${log.action} audit yozuvini tanlash`} checked={checked} onChange={onToggle} type="checkbox" />
      </div>
      <div className="mt-3 grid gap-2 text-sm">
        <Info label="Vaqt" value={formatDateTime(log.createdAt)} />
        <Info label="Actor" value={log.actor} />
        <Info
          label="Shop"
          value={log.shop ? log.shop.name : '-'}
          to={log.shop ? `/service/shops/${log.shop.id}` : undefined}
        />
      </div>
    </article>
  );
}

function ActionBadge({ action }: { action: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-800">
      <History aria-hidden="true" size={13} />
      <span className="truncate">{actionLabel(action)}</span>
    </span>
  );
}

function Info({ label, value, to }: { label: string; value: string; to?: string }) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
      <span className="text-ink-500">{label}</span>
      {to ? (
        <Link className="truncate font-semibold text-brand-700" to={to}>
          {value}
        </Link>
      ) : (
        <span className="min-w-0 truncate text-ink-700">{value}</span>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  children,
  onChange,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-semibold uppercase text-ink-500">{label}</span>
      <select
        className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {children}
      </select>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-semibold uppercase text-ink-500">{label}</span>
      <input
        className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={value}
      />
    </label>
  );
}

function AuditSkeleton() {
  return (
    <div className="space-y-2 p-4" aria-busy="true">
      {Array.from({ length: 8 }).map((_, index) => (
        <div className="h-14 animate-pulse rounded-md bg-ink-100" key={index} />
      ))}
    </div>
  );
}

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-md bg-[#cbd9ce] text-ink-500">
        <Clock3 aria-hidden="true" size={22} />
      </span>
      <p className="mt-3 font-semibold text-ink-950">
        {hasFilters ? "Filter bo'yicha audit topilmadi." : "Hozircha audit yozuvlari yo'q."}
      </p>
      <p className="mt-1 text-sm text-ink-500">
        Platform amallari bajarilganda yozuvlar shu yerda ko'rinadi.
      </p>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
      <p className="font-semibold text-petal-700">Audit tarixini yuklab bo'lmadi.</p>
      <button
        className="mt-4 h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50"
        onClick={onRetry}
        type="button"
      >
        Qayta urinish
      </button>
    </div>
  );
}

function updateParams(
  setSearchParams: ReturnType<typeof useSearchParams>[1],
  searchParams: URLSearchParams,
  updates: Record<string, string | null>,
) {
  const next = new URLSearchParams(searchParams);
  Object.entries(updates).forEach(([key, value]) => {
    if (value) next.set(key, value);
    else next.delete(key);
  });
  setSearchParams(next);
}

function getPage(searchParams: URLSearchParams) {
  const value = Number(searchParams.get('page') ?? '1');
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
}

function getAction(searchParams: URLSearchParams): PlatformAuditAction | undefined {
  const value = searchParams.get('action');
  return auditActions.some((action) => action.value === value) && value
    ? (value as PlatformAuditAction)
    : undefined;
}

function getSort(searchParams: URLSearchParams): NonNullable<ListPlatformAuditQuery['sort']> {
  return searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function actionLabel(action: string) {
  return auditActions.find((item) => item.value === action)?.label ?? action;
}
