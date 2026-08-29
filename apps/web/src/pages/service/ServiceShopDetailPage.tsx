import type {
  SubscriptionStatus,
  ShopPlan,
  UpdatePlatformShopBody,
  UpdateShopSubscriptionBody,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../components/notifications/ToastProvider';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { CopyButton } from '../../components/service/CopyButton';
import { ShopStatusBadge } from '../../components/service/ShopStatusBadge';
import { apiClient } from '../../lib/api-client';

type FieldErrors = Partial<Record<keyof UpdatePlatformShopBody, string>>;
type ConfirmAction =
  | 'block'
  | 'unblock'
  | 'reset'
  | 'revokeSessions'
  | 'archive'
  | 'unarchive'
  | null;

export function ServiceShopDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState<UpdatePlatformShopBody>({});
  const [subscriptionValues, setSubscriptionValues] = useState<UpdateShopSubscriptionBody>({
    subscriptionStatus: 'ACTIVE',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<{
    ownerLogin: string;
    temporaryPassword: string;
  } | null>(null);

  const shopQuery = useQuery({
    enabled: Boolean(id),
    queryKey: ['platform-shop', id],
    queryFn: () => apiClient.platformShops.get(id as string),
    retry: false,
  });
  const plansQuery = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => apiClient.platformPlans.list(),
    retry: false,
  });

  useEffect(() => {
    if (shopQuery.data) {
      setValues({
        name: shopQuery.data.name,
        ownerName: shopQuery.data.ownerName,
        phone: shopQuery.data.phone,
        plan: shopQuery.data.plan,
      });
      setSubscriptionValues({
        subscriptionStatus: shopQuery.data.subscriptionStatus,
        planCode: shopQuery.data.plan,
        subscriptionStartAt: toDateInputValue(shopQuery.data.subscriptionStartAt),
        subscriptionEndAt: toDateInputValue(shopQuery.data.subscriptionEndAt),
      });
    }
  }, [shopQuery.data]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['platform-shop', id] });
    await queryClient.invalidateQueries({ queryKey: ['platform-shops'] });
    await queryClient.invalidateQueries({ queryKey: ['service-dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
  };

  const updateMutation = useMutation({
    mutationFn: () => apiClient.platformShops.update(id as string, values),
    onSuccess: async () => {
      toast.success({ title: "Do'kon yangilandi." });
      await invalidate();
    },
    onError: (error) => {
      const errors = getApiFieldErrors(error);
      setFieldErrors(errors);
      if (Object.keys(errors).length === 0) {
        toast.error({ title: "Do'konni yangilab bo'lmadi." });
      }
    },
  });
  const blockMutation = useMutation({
    mutationFn: () => apiClient.platformShops.block(id as string),
    onSuccess: async () => {
      toast.success({ title: "Do'kon bloklandi." });
      setConfirmAction(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Do'konni bloklab bo'lmadi." }),
  });
  const unblockMutation = useMutation({
    mutationFn: () => apiClient.platformShops.unblock(id as string),
    onSuccess: async () => {
      toast.success({ title: "Do'kon blokdan chiqarildi." });
      setConfirmAction(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Do'konni blokdan chiqarib bo'lmadi." }),
  });
  const subscriptionMutation = useMutation({
    mutationFn: () =>
      apiClient.platformShops.updateSubscription(id as string, {
        subscriptionStatus: subscriptionValues.subscriptionStatus,
        planCode: subscriptionValues.planCode,
        subscriptionStartAt: fromDateInputValue(subscriptionValues.subscriptionStartAt),
        subscriptionEndAt: fromDateInputValue(subscriptionValues.subscriptionEndAt),
    }),
    onSuccess: async () => {
      toast.success({ title: "Obuna ma'lumotlari saqlandi." });
      await invalidate();
    },
    onError: () => toast.error({ title: "Obuna ma'lumotlarini saqlab bo'lmadi." }),
  });
  const resetMutation = useMutation({
    mutationFn: () => apiClient.platformShops.resetOwnerPassword(id as string),
    onSuccess: async (data) => {
      setTemporaryPassword(data);
      toast.success({ title: 'Yangi bir martalik parol yaratildi.' });
      setConfirmAction(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Owner parolini reset qilib bo'lmadi." }),
  });
  const revokeSessionsMutation = useMutation({
    mutationFn: () => apiClient.platformShops.revokeSessions(id as string),
    onSuccess: async (data) => {
      toast.success({ title: `${data.revoked} ta sessiya bekor qilindi.` });
      setConfirmAction(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Sessiyalarni bekor qilib bo'lmadi." }),
  });
  const archiveMutation = useMutation({
    mutationFn: () => apiClient.platformShops.archive(id as string),
    onSuccess: async () => {
      toast.warning({ title: "Do'kon arxivlandi." });
      await queryClient.invalidateQueries({ queryKey: ['platform-shops'] });
      await queryClient.invalidateQueries({ queryKey: ['service-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
      navigate('/service/shops', { replace: true });
    },
    onError: () => toast.error({ title: "Do'konni arxivlab bo'lmadi." }),
  });
  const unarchiveMutation = useMutation({
    mutationFn: () => apiClient.platformShops.unarchive(id as string),
    onSuccess: async () => {
      toast.success({ title: "Do'kon arxivdan chiqarildi." });
      setConfirmAction(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Do'konni arxivdan chiqarib bo'lmadi." }),
  });

  if (!id) return <Navigate replace to="/service/shops" />;
  if (shopQuery.isLoading) return <p className="text-sm text-ink-500">Yuklanmoqda...</p>;
  if (shopQuery.isError || !shopQuery.data) {
    return (
      <p className="rounded-md border border-petal-100 bg-petal-50 p-3 text-sm text-petal-700">
        Do'kon topilmadi.
      </p>
    );
  }

  const shop = shopQuery.data;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateEditForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    updateMutation.mutate();
  }

  function goBack() {
    if (window.history.length > 1) navigate(-1);
    else navigate('/service/shops');
  }

  function confirmCurrentAction() {
    if (confirmAction === 'block') blockMutation.mutate();
    if (confirmAction === 'unblock') unblockMutation.mutate();
    if (confirmAction === 'reset') resetMutation.mutate();
    if (confirmAction === 'revokeSessions') revokeSessionsMutation.mutate();
    if (confirmAction === 'archive') archiveMutation.mutate();
    if (confirmAction === 'unarchive') unarchiveMutation.mutate();
  }

  const pending =
    blockMutation.isPending ||
    unblockMutation.isPending ||
    resetMutation.isPending ||
    revokeSessionsMutation.isPending ||
    archiveMutation.isPending ||
    unarchiveMutation.isPending;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <button
            className="inline-flex h-9 items-center gap-2 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 hover:bg-ink-50"
            onClick={goBack}
            type="button"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Qaytish
          </button>
          <h2 className="mt-2 text-xl font-semibold text-ink-950">{shop.name}</h2>
        </div>
        <ShopStatusBadge status={shop.status} />
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        <InfoCard label="Do'kon" value={shop.name} />
        <InfoCard label="Egasi" value={shop.ownerName} />
        <InfoCard label="Telefon" value={shop.phone} />
        <InfoCard label="Tarif" value={shop.plan} />
        <InfoCard label="Owner login" value={shop.owner?.login ?? '-'} />
        <InfoCard
          label="Oxirgi owner login"
          value={
            shop.owner?.lastLoginAt
              ? new Date(shop.owner.lastLoginAt).toLocaleString('uz-UZ')
              : "hali yo'q"
          }
        />
        <InfoCard
          label="Yaratilgan sana"
          value={new Date(shop.createdAt).toLocaleString('uz-UZ')}
        />
        <InfoCard
          label="Yangilangan sana"
          value={new Date(shop.updatedAt).toLocaleString('uz-UZ')}
        />
        <InfoCard label="Obuna holati" value={shop.subscriptionStatus} />
        <InfoCard label="Faol sessiyalar" value={String(shop.activeSessionCount)} />
        <InfoCard
          label="Obuna tugash sanasi"
          value={shop.subscriptionEndAt ? new Date(shop.subscriptionEndAt).toLocaleDateString('uz-UZ') : '-'}
        />
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm" id="edit">
        <div className="border-b border-ink-200 px-4 py-4">
          <h3 className="font-semibold text-ink-950">Do'konni tahrirlash</h3>
          <p className="mt-1 text-sm text-ink-500">
            Login va password bu formada o'zgartirilmaydi.
          </p>
        </div>
        <form className="space-y-4 p-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              error={fieldErrors.name}
              label="Do'kon nomi"
              onChange={(value) => setValues((current) => ({ ...current, name: value }))}
              value={values.name ?? ''}
            />
            <Field
              error={fieldErrors.ownerName}
              label="Egasi"
              onChange={(value) => setValues((current) => ({ ...current, ownerName: value }))}
              value={values.ownerName ?? ''}
            />
            <Field
              error={fieldErrors.phone}
              label="Telefon"
              onChange={(value) => setValues((current) => ({ ...current, phone: value }))}
              type="tel"
              value={values.phone ?? ''}
            />
            <div>
              <label className="text-sm font-medium text-ink-700">Tarif</label>
              <select
                className="mt-2 h-10 w-full rounded-md border border-ink-200 bg-ink-50 px-3 text-sm"
                onChange={(event) =>
                  setValues((current) => ({ ...current, plan: event.target.value as ShopPlan }))
                }
                value={values.plan ?? 'START'}
              >
                <option>START</option>
                <option>BUSINESS</option>
                <option>PRO</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70"
              disabled={updateMutation.isPending}
              type="submit"
            >
              {updateMutation.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="border-b border-ink-200 px-4 py-4">
          <h3 className="font-semibold text-ink-950">Obuna boshqaruvi</h3>
          <p className="mt-1 text-sm text-ink-500">
            Payment provider ulanmagan MVP: Service Admin muddat va holatni qo'lda boshqaradi.
          </p>
        </div>
        <form
          className="grid gap-4 p-4 sm:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            subscriptionMutation.mutate();
          }}
        >
          <div>
            <label className="text-sm font-medium text-ink-700">Obuna holati</label>
            <select
              className="mt-2 h-10 w-full rounded-md border border-ink-200 bg-ink-50 px-3 text-sm"
              onChange={(event) =>
                setSubscriptionValues((current) => ({
                  ...current,
                  subscriptionStatus: event.target.value as SubscriptionStatus,
                }))
              }
              value={subscriptionValues.subscriptionStatus}
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-ink-700">Tarif</label>
            <select
              className="mt-2 h-10 w-full rounded-md border border-ink-200 bg-ink-50 px-3 text-sm"
              onChange={(event) =>
                setSubscriptionValues((current) => ({
                  ...current,
                  planCode: event.target.value,
                }))
              }
              value={subscriptionValues.planCode ?? shop.plan}
            >
              {(plansQuery.data?.plans ?? []).map((plan) => (
                <option disabled={!plan.isActive} key={plan.code} value={plan.code}>
                  {plan.name} {!plan.isActive ? '(inactive)' : ''}
                </option>
              ))}
              {!plansQuery.data ? <option value={shop.plan}>{shop.plan}</option> : null}
            </select>
          </div>
          <Field
            label="Boshlanish sanasi"
            onChange={(value) =>
              setSubscriptionValues((current) => ({ ...current, subscriptionStartAt: value }))
            }
            type="date"
            value={subscriptionValues.subscriptionStartAt ?? ''}
          />
          <Field
            label="Tugash sanasi"
            onChange={(value) =>
              setSubscriptionValues((current) => ({ ...current, subscriptionEndAt: value }))
            }
            type="date"
            value={subscriptionValues.subscriptionEndAt ?? ''}
          />
          <div className="flex justify-end sm:col-span-4">
            <button
              className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70"
              disabled={subscriptionMutation.isPending}
              type="submit"
            >
              {subscriptionMutation.isPending ? 'Saqlanmoqda...' : 'Obunani saqlash'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
        <h3 className="font-semibold text-ink-950">Xavfsizlik amallari</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {shop.status === 'ACTIVE' ? (
            <button
              className="h-10 rounded-md border border-petal-200 px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50"
              onClick={() => setConfirmAction('block')}
              type="button"
            >
              Bloklash
            </button>
          ) : null}
          {shop.status === 'BLOCKED' ? (
            <button
              className="h-10 rounded-md border border-brand-200 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
              onClick={() => setConfirmAction('unblock')}
              type="button"
            >
              Blokdan chiqarish
            </button>
          ) : null}
          {shop.status !== 'ARCHIVED' ? (
            <>
              <button
                className="h-10 rounded-md border border-sun-200 px-4 text-sm font-semibold text-sun-700 hover:bg-sun-50"
                onClick={() => setConfirmAction('reset')}
                type="button"
              >
                Owner parolini reset qilish
              </button>
              <button
                className="h-10 rounded-md border border-petal-200 px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50"
                onClick={() => setConfirmAction('revokeSessions')}
                type="button"
              >
                Sessiyalarni bekor qilish
              </button>
              <button
                className="inline-flex h-10 items-center gap-2 rounded-md bg-petal-600 px-4 text-sm font-semibold text-white hover:bg-petal-700"
                onClick={() => setConfirmAction('archive')}
                type="button"
              >
                <Archive aria-hidden="true" size={16} />
                Do'konni arxivlash
              </button>
            </>
          ) : null}
          {shop.status === 'ARCHIVED' ? (
            <button
              className="h-10 rounded-md border border-brand-200 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
              onClick={() => setConfirmAction('unarchive')}
              type="button"
            >
              Arxivdan chiqarish
            </button>
          ) : null}
        </div>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
        <h3 className="font-semibold text-ink-950">Qisqa audit tarixi</h3>
        <div className="mt-4 divide-y divide-ink-200">
          {shop.recentAudit.map((log) => (
            <div className="grid gap-2 py-3 text-sm sm:grid-cols-[10rem_1fr]" key={log.id}>
              <p className="text-ink-500">{new Date(log.createdAt).toLocaleString('uz-UZ')}</p>
              <div>
                <p className="font-semibold text-ink-950">{log.action}</p>
                <p className="mt-1 text-ink-600">{log.description}</p>
              </div>
            </div>
          ))}
          {shop.recentAudit.length === 0 ? (
            <p className="py-3 text-sm text-ink-500">Audit yozuvlari hozircha yo'q.</p>
          ) : null}
        </div>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
        <h3 className="font-semibold text-ink-950">Oxirgi notificationlar</h3>
        <div className="mt-4 divide-y divide-ink-200">
          {shop.recentNotifications.map((notification) => (
            <div className="py-3 text-sm" key={notification.id}>
              <p className="font-semibold text-ink-950">{notification.title}</p>
              <p className="mt-1 text-ink-600">{notification.message}</p>
              <p className="mt-1 text-xs text-ink-500">
                {new Date(notification.createdAt).toLocaleString('uz-UZ')}
              </p>
            </div>
          ))}
          {shop.recentNotifications.length === 0 ? (
            <p className="py-3 text-sm text-ink-500">Notificationlar hozircha yo'q.</p>
          ) : null}
        </div>
      </section>

      <ServiceConfirmModal
        confirmLabel={getConfirmLabel(confirmAction)}
        message={getConfirmMessage(confirmAction, shop.name)}
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmCurrentAction}
        open={Boolean(confirmAction)}
        pending={pending}
        title={getConfirmTitle(confirmAction)}
        tone={confirmAction === 'archive' || confirmAction === 'block' ? 'danger' : confirmAction === 'unblock' || confirmAction === 'unarchive' ? 'success' : 'warning'}
      />

      {temporaryPassword ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
          <button
            className="absolute inset-0 bg-ink-950/45"
            onClick={() => setTemporaryPassword(null)}
            type="button"
          />
          <section className="scrollbar-hidden relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink-950">Yangi bir martalik parol</h2>
                <p className="mt-3 text-sm text-ink-500">Bu parol faqat bir marta ko'rsatiladi.</p>
              </div>
              <button
                aria-label="Modal oynani yopish"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50"
                onClick={() => setTemporaryPassword(null)}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <div className="mt-4 rounded-md bg-ink-50 p-4">
              <p className="text-xs text-ink-500">Login</p>
              <p className="font-semibold">{temporaryPassword.ownerLogin}</p>
              <p className="mt-3 text-xs text-ink-500">Parol</p>
              <p className="font-semibold tracking-wide">{temporaryPassword.temporaryPassword}</p>
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <CopyButton
                successMessage="Login va bir martalik parol nusxalandi."
                text={formatTemporaryPasswordCopy(
                  temporaryPassword.ownerLogin,
                  temporaryPassword.temporaryPassword,
                )}
              />
              <button
                className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                onClick={() => setTemporaryPassword(null)}
                type="button"
              >
                Yopish
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-2 font-semibold text-ink-950">{value}</p>
    </article>
  );
}

function Field({
  label,
  value,
  error,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  error?: string;
  type?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700">{label}</label>
      {type === 'tel' ? (
        <div className={`mt-2 flex h-10 items-center rounded-md border bg-ink-50 text-sm text-ink-950 focus-within:border-brand-600 ${error ? 'border-petal-600' : 'border-ink-200'}`}>
          <span className="px-3 font-semibold">+998</span>
          <input
            className="h-full min-w-0 flex-1 bg-transparent px-2 outline-none"
            inputMode="numeric"
            maxLength={9}
            onChange={(event) => {
              const next = uzPhoneLocalDigits(event.target.value);
              onChange(next ? `+998${next}` : '');
            }}
            value={uzPhoneLocalDigits(value)}
          />
        </div>
      ) : (
        <input
          className={`mt-2 h-10 w-full rounded-md border bg-ink-50 px-3 text-sm outline-none ${error ? 'border-petal-600' : 'border-ink-200'}`}
          onChange={(event) => onChange(event.target.value)}
          type={type}
          value={value}
        />
      )}
      {error ? <p className="mt-2 text-sm text-petal-700">{error}</p> : null}
    </div>
  );
}

function uzPhoneLocalDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  return local.slice(0, 9);
}

function toDateInputValue(value: string | null) {
  return value ? value.slice(0, 10) : '';
}

function fromDateInputValue(value: string | null | undefined) {
  return value ? new Date(`${value}T00:00:00.000Z`).toISOString() : null;
}

function formatTemporaryPasswordCopy(login: string, temporaryPassword: string) {
  return `Login: ${login}\nBirmartalik parol: ${temporaryPassword}`;
}

function validateEditForm(values: UpdatePlatformShopBody): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name?.trim()) errors.name = "Do'kon nomini kiriting.";
  if (!values.ownerName?.trim()) errors.ownerName = 'Egasi ismini kiriting.';
  if (!values.phone || !/^\+?[0-9\s()-]{7,20}$/.test(values.phone.trim()))
    errors.phone = "Telefon raqami noto'g'ri.";
  if (values.plan && !['START', 'BUSINESS', 'PRO'].includes(values.plan))
    errors.plan = "Tarif noto'g'ri.";
  return errors;
}

function getApiFieldErrors(error: unknown): FieldErrors {
  const details = (error as { details?: { errors?: FieldErrors } }).details;
  return details?.errors ?? {};
}

function getConfirmTitle(action: ConfirmAction) {
  if (action === 'block') return "Do'konni bloklash";
  if (action === 'unblock') return "Do'konni blokdan chiqarish";
  if (action === 'reset') return 'Owner parolini reset qilish';
  if (action === 'revokeSessions') return 'Shop sessiyalarini bekor qilish';
  if (action === 'archive') return "Do'konni arxivlash";
  if (action === 'unarchive') return "Do'konni arxivdan chiqarish";
  return 'Amalni tasdiqlang';
}

function getConfirmMessage(action: ConfirmAction, shopName: string) {
  if (action === 'block') return `${shopName} bloklanadi va faol sessiyalari bekor qilinadi.`;
  if (action === 'unblock') return `${shopName} yana faol holatga o'tkaziladi.`;
  if (action === 'reset')
    return `${shopName} owneri uchun yangi bir martalik parol yaratiladi. Eski sessiyalar bekor qilinadi.`;
  if (action === 'revokeSessions')
    return `${shopName} uchun barcha faol shop sessiyalari bekor qilinadi. Userlar qayta login qiladi.`;
  if (action === 'archive')
    return "Ushbu do'konni arxivlamoqchimisiz?\n\nDo'kon faol ro'yxatdan olib tashlanadi, lekin ma'lumotlar o'chirilmaydi.";
  if (action === 'unarchive')
    return `${shopName} arxivdan chiqarilib, faol holatga qaytariladi.`;
  return 'Davom etishni tasdiqlaysizmi?';
}

function getConfirmLabel(action: ConfirmAction) {
  if (action === 'block') return 'Bloklash';
  if (action === 'unblock') return 'Blokdan chiqarish';
  if (action === 'reset') return 'Reset qilish';
  if (action === 'revokeSessions') return 'Sessiyalarni bekor qilish';
  if (action === 'archive') return 'Arxivlash';
  if (action === 'unarchive') return 'Arxivdan chiqarish';
  return 'Tasdiqlash';
}
