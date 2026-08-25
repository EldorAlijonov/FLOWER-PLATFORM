import type {
  ListPlatformShopsQuery,
  PlatformShop,
  ResetOwnerPasswordResponse,
  ShopPlan,
  ShopStatus,
  SubscriptionStatus,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type React from 'react';
import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../../components/notifications/ToastProvider';
import { CopyButton } from '../../components/service/CopyButton';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { ServiceCreateShopModal } from '../../components/service/ServiceCreateShopModal';
import { ServicePagination } from '../../components/service/ServicePagination';
import { ShopStatusBadge } from '../../components/service/ShopStatusBadge';
import { apiClient } from '../../lib/api-client';

type ConfirmAction =
  | { type: 'block'; shop: PlatformShop }
  | { type: 'unblock'; shop: PlatformShop }
  | { type: 'reset'; shop: PlatformShop }
  | { type: 'archive'; shop: PlatformShop }
  | { type: 'unarchive'; shop: PlatformShop };

const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [20, 50, 100];
const ACTIONS_DROPDOWN_HEIGHT = 232;

export function ServiceShopsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const createModalOpen = searchParams.get('new') === '1';
  const currentPage = getPageParam(searchParams);
  const limit = getLimitParam(searchParams);
  const q = searchParams.get('q') ?? '';
  const status = getStatusParam(searchParams);
  const plan = getPlanParam(searchParams);
  const subscriptionStatus = getSubscriptionStatusParam(searchParams);
  const sort = getSortParam(searchParams);
  const [openActionsId, setOpenActionsId] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<ResetOwnerPasswordResponse | null>(
    null,
  );
  const [searchValue, setSearchValue] = useState(q);
  const listQuery: ListPlatformShopsQuery = {
    page: currentPage,
    limit,
    q: q || undefined,
    status,
    plan,
    subscriptionStatus,
    sort,
  };
  const shopsQuery = useQuery({
    queryKey: ['platform-shops', listQuery],
    queryFn: () => apiClient.platformShops.list(listQuery),
    placeholderData: (previousData) => previousData,
    retry: false,
  });

  useEffect(() => {
    setSearchValue(q);
  }, [q]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const nextQuery = searchValue.trim();

      if (nextQuery === q) return;

      updateParams(setSearchParams, searchParams, {
        q: nextQuery || null,
        page: '1',
        action: null,
      });
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [q, searchParams, searchValue, setSearchParams]);

  const refreshLists = async () => {
    await queryClient.invalidateQueries({ queryKey: ['platform-shops'] });
    await queryClient.invalidateQueries({ queryKey: ['service-dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
  };

  const blockMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformShops.block(id),
    onSuccess: async () => {
      toast.success({ title: "Do'kon bloklandi." });
      setConfirmAction(null);
      await refreshLists();
    },
    onError: () => toast.error({ title: "Do'konni bloklab bo'lmadi." }),
  });
  const unblockMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformShops.unblock(id),
    onSuccess: async () => {
      toast.success({ title: "Do'kon blokdan chiqarildi." });
      setConfirmAction(null);
      await refreshLists();
    },
    onError: () => toast.error({ title: "Do'konni blokdan chiqarib bo'lmadi." }),
  });
  const resetMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformShops.resetOwnerPassword(id),
    onSuccess: async (data) => {
      setTemporaryPassword(data);
      toast.success({ title: 'Yangi bir martalik parol yaratildi.' });
      setConfirmAction(null);
      await refreshLists();
    },
    onError: () => toast.error({ title: "Owner parolini reset qilib bo'lmadi." }),
  });
  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformShops.archive(id),
    onSuccess: async () => {
      toast.warning({ title: "Do'kon arxivlandi." });
      setConfirmAction(null);
      await refreshLists();
    },
    onError: () => toast.error({ title: "Do'konni arxivlab bo'lmadi." }),
  });
  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformShops.unarchive(id),
    onSuccess: async () => {
      toast.success({ title: "Do'kon arxivdan chiqarildi." });
      setConfirmAction(null);
      await refreshLists();
    },
    onError: () => toast.error({ title: "Do'konni arxivdan chiqarib bo'lmadi." }),
  });

  function setCurrentPage(nextPage: number) {
    updateParams(setSearchParams, searchParams, { page: String(nextPage), action: null });
  }

  function setLimit(nextLimit: number) {
    updateParams(setSearchParams, searchParams, {
      limit: String(nextLimit),
      page: '1',
      action: null,
    });
  }

  function setFilter(key: 'status' | 'plan' | 'subscriptionStatus' | 'sort', value: string) {
    updateParams(setSearchParams, searchParams, {
      [key]: value || null,
      page: '1',
      action: null,
    });
  }

  function openCreateModal() {
    updateParams(setSearchParams, searchParams, { new: '1' });
  }

  function closeCreateModal() {
    updateParams(setSearchParams, searchParams, { new: null });
  }

  function requestAction(action: ConfirmAction) {
    setOpenActionsId('');
    setConfirmAction(action);
  }

  function confirmCurrentAction() {
    if (!confirmAction) return;
    if (confirmAction.type === 'block') blockMutation.mutate(confirmAction.shop.id);
    if (confirmAction.type === 'unblock') unblockMutation.mutate(confirmAction.shop.id);
    if (confirmAction.type === 'reset') resetMutation.mutate(confirmAction.shop.id);
    if (confirmAction.type === 'archive') archiveMutation.mutate(confirmAction.shop.id);
    if (confirmAction.type === 'unarchive') unarchiveMutation.mutate(confirmAction.shop.id);
  }

  const pending =
    blockMutation.isPending ||
    unblockMutation.isPending ||
    resetMutation.isPending ||
    archiveMutation.isPending ||
    unarchiveMutation.isPending;
  const shops = shopsQuery.data?.items ?? [];
  const pagination = shopsQuery.data?.pagination ?? {
    page: currentPage,
    limit,
    total: 0,
    totalPages: 1,
  };
  const hasFilters = Boolean(q || status || plan || subscriptionStatus);
  const isInitialLoading = shopsQuery.isLoading && !shopsQuery.data;

  return (
    <div className="mx-auto flex h-[calc(100vh-6.5rem)] max-w-7xl flex-col gap-5 overflow-hidden">
      <section className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Do'konlar</h2>
          <p className="mt-1 text-sm text-ink-500">
            Do'konlarni qidirish, holatni boshqarish va owner xavfsizlik amallari.
          </p>
        </div>
        <button
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 focus:outline-none focus:ring-4 focus:ring-brand-100"
          onClick={openCreateModal}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          Yangi do'kon
        </button>
      </section>

      <section className="flex min-h-0 flex-1 flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="shrink-0 border-b border-ink-200 p-4">
          <div className="grid gap-3 xl:grid-cols-[minmax(20rem,1fr)_auto_auto_auto_auto] xl:items-end">
            <label className="relative block min-w-0">
              <span className="mb-2 block text-xs font-semibold uppercase text-ink-500">
                Qidirish
              </span>
              <Search
                aria-hidden="true"
                className="absolute left-3 top-[2.35rem] text-ink-500"
                size={17}
              />
              <input
                className="h-10 w-full rounded-md border border-ink-200 bg-ink-50 pl-10 pr-3 text-sm outline-none focus:border-brand-600 focus:bg-[#dfe8df] focus:ring-4 focus:ring-brand-100"
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Do'kon, egasi, telefon yoki login bo'yicha qidirish..."
                type="search"
                value={searchValue}
              />
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:contents">
              <SelectField
                label="Status"
                onChange={(value) => setFilter('status', value)}
                value={status ?? ''}
              >
                <option value="">Barchasi</option>
                <option value="ACTIVE">Faol</option>
                <option value="BLOCKED">Bloklangan</option>
                <option value="ARCHIVED">Arxivlangan</option>
              </SelectField>
              <SelectField
                label="Tarif"
                onChange={(value) => setFilter('plan', value)}
                value={plan ?? ''}
              >
                <option value="">Barchasi</option>
                <option value="START">START</option>
                <option value="BUSINESS">BUSINESS</option>
                <option value="PRO">PRO</option>
              </SelectField>
              <SelectField
                label="Obuna"
                onChange={(value) => setFilter('subscriptionStatus', value)}
                value={subscriptionStatus ?? ''}
              >
                <option value="">Barchasi</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </SelectField>
              <SelectField
                className="col-span-2 sm:col-span-1"
                label="Tartiblash"
                onChange={(value) => setFilter('sort', value)}
                value={sort}
              >
                <option value="created_desc">Yangi yaratilganlar</option>
                <option value="created_asc">Eski yaratilganlar</option>
                <option value="name_asc">Nomi A-Z</option>
                <option value="name_desc">Nomi Z-A</option>
              </SelectField>
            </div>
          </div>
        </div>

        <div className="scrollbar-hidden min-h-0 flex-1 overflow-auto">
          {isInitialLoading ? <ShopListSkeleton /> : null}

          {shopsQuery.isError ? (
            <ErrorState onRetry={() => void shopsQuery.refetch()} />
          ) : null}

          {!isInitialLoading && !shopsQuery.isError && pagination.total === 0 ? (
            <EmptyState hasFilters={hasFilters} onCreate={openCreateModal} />
          ) : null}

          {shops.length > 0 ? (
            <>
              <div className="hidden md:block">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-ink-50 text-xs uppercase text-ink-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Do'kon</th>
                      <th className="px-4 py-3 font-medium">Egasi</th>
                      <th className="px-4 py-3 font-medium">Login</th>
                      <th className="px-4 py-3 font-medium">Telefon</th>
                      <th className="px-4 py-3 font-medium">Tarif</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Yaratilgan sana</th>
                      <th className="px-4 py-3 text-right font-medium">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {shops.map((shop) => (
                      <tr className="transition hover:bg-[#f2f7f1]" key={shop.id}>
                        <td className="px-4 py-4 font-semibold text-ink-950">{shop.name}</td>
                        <td className="px-4 py-4 text-ink-600">{shop.ownerName}</td>
                        <td className="px-4 py-4 text-ink-600">
                          {shop.ownerLogin ? `@${shop.ownerLogin}` : '-'}
                        </td>
                        <td className="px-4 py-4 text-ink-600">{shop.phone}</td>
                        <td className="px-4 py-4 font-medium text-ink-700">{shop.plan}</td>
                        <td className="px-4 py-4">
                          <ShopStatusBadge status={shop.status} />
                        </td>
                        <td className="px-4 py-4 text-ink-600">{formatDate(shop.createdAt)}</td>
                        <td className="px-4 py-4 text-right">
                          <ActionsDropdown
                            onArchive={() => requestAction({ type: 'archive', shop })}
                            onBlock={() => requestAction({ type: 'block', shop })}
                            onClose={() => setOpenActionsId('')}
                            onEdit={() => navigate(`/service/shops/${shop.id}#edit`)}
                            onReset={() => requestAction({ type: 'reset', shop })}
                            onToggle={() =>
                              setOpenActionsId(openActionsId === shop.id ? '' : shop.id)
                            }
                            onUnarchive={() => requestAction({ type: 'unarchive', shop })}
                            onUnblock={() => requestAction({ type: 'unblock', shop })}
                            open={openActionsId === shop.id}
                            shop={shop}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 p-3 md:hidden">
                {shops.map((shop) => (
                  <article
                    className="space-y-4 rounded-md border border-ink-200 bg-[#d7e2d9] p-4 shadow-sm"
                    key={shop.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-ink-950">{shop.name}</h3>
                        <p className="mt-1 text-sm text-ink-600">{shop.ownerName}</p>
                        <p className="mt-1 text-xs text-ink-500">
                          {shop.ownerLogin ? `@${shop.ownerLogin}` : '-'}
                        </p>
                      </div>
                      <ShopStatusBadge status={shop.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <span className="text-ink-500">Telefon</span>
                      <span className="text-right text-ink-700">{shop.phone}</span>
                      <span className="text-ink-500">Tarif</span>
                      <span className="text-right font-medium text-ink-700">{shop.plan}</span>
                      <span className="text-ink-500">Yaratilgan</span>
                      <span className="text-right text-ink-700">{formatDate(shop.createdAt)}</span>
                    </div>
                    <div className="flex justify-end">
                      <ActionsDropdown
                        onArchive={() => requestAction({ type: 'archive', shop })}
                        onBlock={() => requestAction({ type: 'block', shop })}
                        onClose={() => setOpenActionsId('')}
                        onEdit={() => navigate(`/service/shops/${shop.id}#edit`)}
                        onReset={() => requestAction({ type: 'reset', shop })}
                        onToggle={() =>
                          setOpenActionsId(openActionsId === shop.id ? '' : shop.id)
                        }
                        onUnarchive={() => requestAction({ type: 'unarchive', shop })}
                        onUnblock={() => requestAction({ type: 'unblock', shop })}
                        open={openActionsId === shop.id}
                        shop={shop}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {!shopsQuery.isError ? (
          <ServicePagination
            onPageChange={setCurrentPage}
            onPageSizeChange={setLimit}
            page={pagination.page}
            pageSize={pagination.limit}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            totalItems={pagination.total}
          />
        ) : null}
      </section>

      <ServiceCreateShopModal onClose={closeCreateModal} open={createModalOpen} />
      <ServiceConfirmModal
        confirmLabel={getConfirmLabel(confirmAction)}
        message={getConfirmMessage(confirmAction)}
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmCurrentAction}
        open={Boolean(confirmAction)}
        pending={pending}
        title={getConfirmTitle(confirmAction)}
        tone={getConfirmTone(confirmAction)}
      />
      <TemporaryPasswordModal
        onClose={() => setTemporaryPassword(null)}
        value={temporaryPassword}
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  className = '',
  children,
  onChange,
}: {
  label: string;
  value: string;
  className?: string;
  children: React.ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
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

function ActionsDropdown({
  shop,
  open,
  onToggle,
  onClose,
  onEdit,
  onBlock,
  onUnblock,
  onReset,
  onArchive,
  onUnarchive,
}: {
  shop: PlatformShop;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onEdit: () => void;
  onBlock: () => void;
  onUnblock: () => void;
  onReset: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});

  useEffect(() => {
    if (!open) return;

    function closeOnOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      onClose();
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('mousedown', closeOnOutside);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose, open]);

  function handleToggle() {
    const rect = buttonRef.current?.getBoundingClientRect();

    if (rect) {
      const width = Math.min(256, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom;
      const opensUp = spaceBelow < ACTIONS_DROPDOWN_HEIGHT && rect.top > spaceBelow;
      setStyle(
        opensUp
          ? { bottom: window.innerHeight - rect.top + 8, left, width }
          : { top: rect.bottom + 8, left, width },
      );
    }

    onToggle();
  }

  const itemClass =
    'flex w-full items-center gap-2 rounded px-3 py-2 text-left font-medium hover:bg-ink-50';

  return (
    <>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${shop.name} amallari`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50 focus:outline-none focus:ring-4 focus:ring-brand-100"
        onClick={handleToggle}
        ref={buttonRef}
        type="button"
      >
        <MoreHorizontal aria-hidden="true" size={18} />
      </button>
      {open ? (
        <div
          className="fixed z-30 rounded-md border border-ink-200 bg-[#dfe8df] p-1 text-sm shadow-lg"
          ref={menuRef}
          role="menu"
          style={style}
        >
          <Link
            className={`${itemClass} text-brand-700`}
            onClick={onClose}
            role="menuitem"
            to={`/service/shops/${shop.id}`}
          >
            <Eye aria-hidden="true" size={16} />
            Ko'rish
          </Link>
          {shop.status !== 'ARCHIVED' ? (
            <button
              className={`${itemClass} text-ink-700`}
              onClick={() => {
                onEdit();
                onClose();
              }}
              role="menuitem"
              type="button"
            >
              <Pencil aria-hidden="true" size={16} />
              Tahrirlash
            </button>
          ) : null}
          {shop.status === 'ACTIVE' ? (
            <button
              className={`${itemClass} text-petal-700`}
              onClick={onBlock}
              role="menuitem"
              type="button"
            >
              <Ban aria-hidden="true" size={16} />
              Bloklash
            </button>
          ) : null}
          {shop.status === 'BLOCKED' ? (
            <button
              className={`${itemClass} text-brand-700`}
              onClick={onUnblock}
              role="menuitem"
              type="button"
            >
              <CheckCircle2 aria-hidden="true" size={16} />
              Faollashtirish
            </button>
          ) : null}
          {shop.status !== 'ARCHIVED' ? (
            <>
              <button
                className={`${itemClass} text-sun-700`}
                onClick={onReset}
                role="menuitem"
                type="button"
              >
                <KeyRound aria-hidden="true" size={16} />
                Bir martalik parol yaratish
              </button>
              <button
                className={`${itemClass} text-petal-700`}
                onClick={onArchive}
                role="menuitem"
                type="button"
              >
                <Archive aria-hidden="true" size={16} />
                Arxivlash
              </button>
            </>
          ) : (
            <button
              className={`${itemClass} text-brand-700`}
              onClick={onUnarchive}
              role="menuitem"
              type="button"
            >
              <CheckCircle2 aria-hidden="true" size={16} />
              Arxivdan chiqarish
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}

function TemporaryPasswordModal({
  value,
  onClose,
}: {
  value: ResetOwnerPasswordResponse | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!value) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, value]);

  if (!value) return null;

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6"
      role="dialog"
    >
      <button
        aria-label="Modal oynani yopish"
        className="absolute inset-0 bg-ink-950/45"
        onClick={onClose}
        type="button"
      />
      <section className="scrollbar-hidden relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Yangi bir martalik parol</h2>
            <p className="mt-2 text-sm text-ink-500">
              Bu parol faqat bir marta ko'rsatiladi.
            </p>
          </div>
          <button
            aria-label="Modal oynani yopish"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        <div className="mt-4 rounded-md bg-ink-50 p-4">
          <p className="text-xs text-ink-500">Login</p>
          <p className="font-semibold text-ink-950">{value.ownerLogin}</p>
          <p className="mt-3 text-xs text-ink-500">Parol</p>
          <p className="break-all font-semibold tracking-wide text-ink-950">
            {value.temporaryPassword}
          </p>
        </div>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            onClick={onClose}
            type="button"
          >
            Yopish
          </button>
          <CopyButton
            successMessage="Login va bir martalik parol nusxalandi."
            text={formatTemporaryPasswordCopy(value.ownerLogin, value.temporaryPassword)}
          />
        </div>
      </section>
    </div>
  );
}

function ShopListSkeleton() {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div className="h-14 animate-pulse rounded-md bg-ink-100" key={index} />
      ))}
    </div>
  );
}

function EmptyState({
  hasFilters,
  onCreate,
}: {
  hasFilters: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
      <p className="font-semibold text-ink-950">
        {hasFilters ? "Qidiruv bo'yicha do'kon topilmadi." : "Hozircha do'konlar mavjud emas."}
      </p>
      {!hasFilters ? (
        <button
          className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
          onClick={onCreate}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          Yangi do'kon
        </button>
      ) : null}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
      <p className="font-semibold text-petal-700">Do'konlarni yuklab bo'lmadi.</p>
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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('uz-UZ');
}

function getPageParam(searchParams: URLSearchParams) {
  const page = Number(searchParams.get('page') ?? '1');
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

function getLimitParam(searchParams: URLSearchParams) {
  const limit = Number(searchParams.get('limit') ?? String(DEFAULT_PAGE_SIZE));
  return PAGE_SIZE_OPTIONS.includes(limit) ? limit : DEFAULT_PAGE_SIZE;
}

function getStatusParam(searchParams: URLSearchParams): ShopStatus | undefined {
  const value = searchParams.get('status');
  return value === 'ACTIVE' || value === 'BLOCKED' || value === 'ARCHIVED' ? value : undefined;
}

function getPlanParam(searchParams: URLSearchParams): ShopPlan | undefined {
  const value = searchParams.get('plan');
  return value === 'START' || value === 'BUSINESS' || value === 'PRO' ? value : undefined;
}

function getSubscriptionStatusParam(searchParams: URLSearchParams): SubscriptionStatus | undefined {
  const value = searchParams.get('subscriptionStatus');
  return value === 'ACTIVE' || value === 'EXPIRED' || value === 'SUSPENDED'
    ? value
    : undefined;
}

function getSortParam(searchParams: URLSearchParams): NonNullable<ListPlatformShopsQuery['sort']> {
  const value = searchParams.get('sort');
  if (value === 'created_asc' || value === 'name_asc' || value === 'name_desc') return value;
  return 'created_desc';
}

function formatTemporaryPasswordCopy(login: string, temporaryPassword: string) {
  return `Login: ${login}\nBirmartalik parol: ${temporaryPassword}`;
}

function getConfirmTitle(action: ConfirmAction | null) {
  if (!action) return 'Amalni tasdiqlang';
  if (action.type === 'block') return "Do'konni bloklash";
  if (action.type === 'unblock') return "Do'konni faollashtirish";
  if (action.type === 'reset') return 'Bir martalik parol yaratish';
  if (action.type === 'unarchive') return "Do'konni arxivdan chiqarish";
  return "Do'konni arxivlash";
}

function getConfirmMessage(action: ConfirmAction | null) {
  if (!action) return 'Davom etishni tasdiqlaysizmi?';
  if (action.type === 'block') {
    return "Do'konni bloklamoqchimisiz?\n\nDo'kon foydalanuvchilari tizimga kira olmaydi. Mavjud sessiyalar bekor qilinadi.";
  }
  if (action.type === 'unblock') {
    return `${action.shop.name} yana faol holatga o'tkaziladi.`;
  }
  if (action.type === 'reset') {
    return `${action.shop.name} owneri uchun yangi bir martalik parol yaratiladi. Eski sessiyalar bekor qilinadi.`;
  }
  if (action.type === 'unarchive') {
    return `${action.shop.name} arxivdan chiqarilib, faol holatga qaytariladi.`;
  }
  return "Ushbu do'konni arxivlamoqchimisiz?\n\nDo'kon faol ro'yxatdan olib tashlanadi, lekin ma'lumotlar o'chirilmaydi.";
}

function getConfirmLabel(action: ConfirmAction | null) {
  if (!action) return 'Tasdiqlash';
  if (action.type === 'block') return 'Bloklash';
  if (action.type === 'unblock') return 'Faollashtirish';
  if (action.type === 'reset') return 'Parol yaratish';
  if (action.type === 'unarchive') return 'Arxivdan chiqarish';
  return 'Arxivlash';
}

function getConfirmTone(action: ConfirmAction | null) {
  if (action?.type === 'block' || action?.type === 'archive') return 'danger';
  if (action?.type === 'unblock' || action?.type === 'unarchive') return 'success';
  return 'warning';
}
