import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { CheckSquare, Search, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { ServicePagination } from '../../components/service/ServicePagination';
import { apiClient } from '../../lib/api-client';

const AUDIT_PAGE_SIZE = 10;
const auditActions = [
  'SHOP_CREATED',
  'SHOP_UPDATED',
  'SHOP_BLOCKED',
  'SHOP_UNBLOCKED',
  'SHOP_ARCHIVED',
  'SHOP_UNARCHIVED',
  'SHOP_SESSIONS_REVOKED',
  'OWNER_PASSWORD_RESET',
  'SUBSCRIPTION_UPDATED',
  'PLATFORM_LOGIN_SUCCESS',
  'PLATFORM_LOGIN_FAILED',
  'SHOP_LOGIN_SUCCESS',
  'SHOP_LOGIN_FAILED',
  'PLATFORM_PASSWORD_CHANGED',
  'SESSION_REVOKED',
];

export function ServiceAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const page = getPageParam(searchParams);
  const q = searchParams.get('q') ?? '';
  const action = searchParams.get('action') ?? '';
  const shopId = searchParams.get('shopId') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const [searchValue, setSearchValue] = useState(q);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<'selected' | 'clear' | null>(null);
  const auditQuery = useQuery({
    queryKey: ['platform-audit', { page, q, action, shopId, from, to }],
    queryFn: () =>
      apiClient.platformAudit.list({
        page,
        limit: AUDIT_PAGE_SIZE,
        q: q || undefined,
        action: action || undefined,
        shopId: shopId || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
    retry: false,
  });
  const deleteSelectedMutation = useMutation({
    mutationFn: (ids: string[]) => apiClient.platformAudit.deleteSelected(ids),
    onSuccess: async () => {
      setSelectedIds([]);
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-dashboard'] });
    },
  });
  const clearMutation = useMutation({
    mutationFn: () => apiClient.platformAudit.clear(),
    onSuccess: async () => {
      setSelectedIds([]);
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-dashboard'] });
    },
  });

  useEffect(() => setSearchValue(q), [q]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchValue.trim()) next.set('q', searchValue.trim());
      else next.delete('q');
      next.set('page', '1');

      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next);
      }
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [searchParams, searchValue, setSearchParams]);

  const logs = auditQuery.data?.items ?? [];
  const pagination = auditQuery.data?.pagination ?? {
    page,
    limit: AUDIT_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  };
  const pageIds = logs.map((log) => log.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const pending = deleteSelectedMutation.isPending || clearMutation.isPending;

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => pageIds.includes(id)));
  }, [logs.map((log) => log.id).join('|')]);

  function setFilter(key: 'action' | 'from' | 'to', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  }

  function setPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function toggleSelectAll() {
    if (allPageSelected) {
      setSelectedIds([]);
      return;
    }

    setSelectedIds(pageIds);
  }

  function confirmCurrentAction() {
    if (confirmAction === 'selected') {
      deleteSelectedMutation.mutate(selectedIds);
    }

    if (confirmAction === 'clear') {
      clearMutation.mutate();
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-6.5rem)] max-w-7xl flex-col gap-5">
      <section className="shrink-0 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Faollik tarixi</h2>
          <p className="mt-1 text-sm text-ink-500">Service Panel amallari audit loglari.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md border border-ink-200 bg-[#dfe8df] px-3 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            disabled={logs.length === 0}
            onClick={toggleSelectAll}
            type="button"
          >
            <CheckSquare aria-hidden="true" size={16} />
            {allPageSelected ? 'Tanlovni bekor qilish' : 'Barchasini tanlash'}
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md border border-petal-200 bg-[#dfe8df] px-3 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmAction('selected')}
            type="button"
          >
            <Trash2 aria-hidden="true" size={16} />
            Tanlanganlarni o'chirish
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md bg-petal-600 px-3 text-sm font-semibold text-white hover:bg-petal-700 disabled:opacity-50"
            disabled={pagination.total === 0}
            onClick={() => setConfirmAction('clear')}
            type="button"
          >
            <Trash2 aria-hidden="true" size={16} />
            Tarixni tozalash
          </button>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="shrink-0 border-b border-ink-200 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block w-full max-w-md">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
                size={17}
              />
              <span className="sr-only">Audit qidirish</span>
              <input
                className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 pl-10 pr-3 text-sm outline-none focus:border-brand-600 focus:bg-[#dfe8df] focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Qidirish..."
                type="search"
                value={searchValue}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                className="h-10 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setFilter('action', event.target.value)}
                value={action}
              >
                <option value="">Barcha amallar</option>
                {auditActions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <input
                className="h-10 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setFilter('from', event.target.value)}
                type="date"
                value={from}
              />
              <input
                className="h-10 rounded-md border border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setFilter('to', event.target.value)}
                type="date"
                value={to}
              />
            </div>
          </div>
        </div>
        {auditQuery.isLoading ? <p className="p-4 text-sm text-ink-500">Yuklanmoqda...</p> : null}
        {auditQuery.isError ? (
          <p className="p-4 text-sm text-petal-700">Audit tarixini yuklab bo'lmadi.</p>
        ) : null}
        {auditQuery.data ? (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-ink-50 text-xs uppercase text-ink-500">
                <tr>
                  <th className="w-12 px-4 py-3 font-medium">
                    <input
                      aria-label="Barcha audit yozuvlarini tanlash"
                      checked={allPageSelected}
                      className="h-4 w-4 rounded border-ink-300"
                      onChange={toggleSelectAll}
                      type="checkbox"
                    />
                  </th>
                  <th className="w-16 px-4 py-3 font-medium">No.</th>
                  <th className="px-4 py-3 font-medium">Sana</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Do'kon</th>
                  <th className="px-4 py-3 font-medium">Izoh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {logs.map((log, index) => (
                  <tr className="transition hover:bg-[#f2f7f1]" key={log.id}>
                    <td className="px-4 py-4">
                      <input
                        aria-label={`${log.action} audit yozuvini tanlash`}
                        checked={selectedIds.includes(log.id)}
                        className="h-4 w-4 rounded border-ink-300"
                        onChange={() => toggleSelected(log.id)}
                        type="checkbox"
                      />
                    </td>
                    <td className="px-4 py-4 font-medium text-ink-500">
                      {(pagination.page - 1) * AUDIT_PAGE_SIZE + index + 1}
                    </td>
                    <td className="px-4 py-4 text-ink-600">
                      {new Date(log.createdAt).toLocaleString('uz-UZ')}
                    </td>
                    <td className="px-4 py-4 font-semibold text-ink-950">{log.actor}</td>
                    <td className="px-4 py-4">
                      <span className="rounded-md bg-ink-100 px-2 py-1 text-xs font-semibold text-ink-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-ink-600">{log.shop?.name ?? '-'}</td>
                    <td className="px-4 py-4 text-ink-600">{log.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {!auditQuery.isLoading && !auditQuery.isError ? (
          <ServicePagination
            onPageChange={setPage}
            page={pagination.page}
            pageSize={AUDIT_PAGE_SIZE}
            totalItems={pagination.total}
          />
        ) : null}
      </section>

      <ServiceConfirmModal
        confirmLabel={confirmAction === 'clear' ? 'Tozalash' : "O'chirish"}
        message={
          confirmAction === 'clear'
            ? "Barcha faollik tarixi o'chiriladi. Davom etasizmi?"
            : `${selectedIds.length} ta audit yozuvi o'chiriladi. Davom etasizmi?`
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmCurrentAction}
        open={Boolean(confirmAction)}
        pending={pending}
        title={confirmAction === 'clear' ? 'Tarixni tozalash' : "Tanlanganlarni o'chirish"}
        tone="danger"
      />
    </div>
  );
}

function getPageParam(searchParams: URLSearchParams) {
  const page = Number(searchParams.get('page') ?? '1');
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}
