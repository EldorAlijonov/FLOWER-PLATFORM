import type { PlatformPlan, UpsertPlatformPlanBody } from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Pencil, Plus, Power, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { useToast } from '../../components/notifications/ToastProvider';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { apiClient } from '../../lib/api-client';

type PlanFormValues = UpsertPlatformPlanBody & { code: string; featuresText: string };
type PlanFormErrors = Partial<Record<keyof PlanFormValues | 'form', string>>;

const emptyValues: PlanFormValues = {
  code: '',
  name: '',
  description: '',
  maxBranches: 1,
  maxUsers: 3,
  features: [],
  featuresText: '',
  isActive: true,
};

export function ServicePlansPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editingPlan, setEditingPlan] = useState<PlatformPlan | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<PlatformPlan | null>(null);
  const plansQuery = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => apiClient.platformPlans.list(),
    retry: false,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['platform-plans'] });
    await queryClient.invalidateQueries({ queryKey: ['platform-shops'] });
    await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
  };

  const toggleMutation = useMutation({
    mutationFn: (plan: PlatformPlan) =>
      plan.isActive
        ? apiClient.platformPlans.deactivate(plan.code)
        : apiClient.platformPlans.activate(plan.code),
    onSuccess: async (plan) => {
      toast.success({
        title: plan.isActive ? 'Tarif faollashtirildi.' : 'Tarif nofaol qilindi.',
      });
      setToggleTarget(null);
      await invalidate();
    },
    onError: () => toast.error({ title: "Tarif holatini o'zgartirib bo'lmadi." }),
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Tariflar / obuna</h2>
          <p className="mt-1 text-sm text-ink-500">
            Tarif limitlari, featurelar va shop obuna holatlari.
          </p>
        </div>
        <button
          className="inline-flex h-10 w-fit items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
          onClick={() => setCreateOpen(true)}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          Tarif yaratish
        </button>
      </section>

      {plansQuery.isLoading ? <PlansSkeleton /> : null}
      {plansQuery.isError ? <ErrorState onRetry={() => void plansQuery.refetch()} /> : null}
      {plansQuery.data && plansQuery.data.plans.length === 0 ? <EmptyState /> : null}

      {plansQuery.data && plansQuery.data.plans.length > 0 ? (
        <>
          <section className="grid gap-4 lg:grid-cols-3">
            {plansQuery.data.plans.map((plan) => (
              <article
                className="rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-sm"
                key={plan.code}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-brand-700">{plan.name}</p>
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${
                          plan.isActive
                            ? 'bg-brand-50 text-brand-800'
                            : 'bg-ink-100 text-ink-600'
                        }`}
                      >
                        {plan.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-600">{plan.description}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#cbd9ce] px-2 py-1 text-xs font-semibold text-ink-700">
                    {plan.shopsCount} shop
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <Info label="Kod" value={plan.code} />
                  <Info label="Filial limit" value={String(plan.maxBranches)} />
                  <Info label="User limit" value={String(plan.maxUsers)} />
                  <Info label="Yangilangan" value={new Date(plan.updatedAt).toLocaleDateString('uz-UZ')} />
                </div>

                <ul className="mt-4 space-y-2 text-sm text-ink-600">
                  {plan.features.length > 0 ? (
                    plan.features.map((feature) => (
                      <li className="rounded-md bg-ink-50 px-3 py-2" key={feature}>
                        {feature}
                      </li>
                    ))
                  ) : (
                    <li className="rounded-md bg-ink-50 px-3 py-2 text-ink-500">
                      Featurelar kiritilmagan.
                    </li>
                  )}
                </ul>

                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <button
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 hover:bg-ink-50"
                    onClick={() => setEditingPlan(plan)}
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={15} />
                    Tahrirlash
                  </button>
                  <button
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-sun-200 px-3 text-sm font-semibold text-sun-700 hover:bg-sun-50"
                    onClick={() => setToggleTarget(plan)}
                    type="button"
                  >
                    <Power aria-hidden="true" size={15} />
                    {plan.isActive ? 'Nofaol qilish' : 'Faollashtirish'}
                  </button>
                </div>
              </article>
            ))}
          </section>

          <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-sm">
            <h3 className="font-semibold text-ink-950">Obuna holatlari</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {Object.entries(plansQuery.data.subscriptionStatuses).map(([status, count]) => (
                <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-4" key={status}>
                  <p className="text-sm text-ink-500">{status}</p>
                  <p className="mt-2 text-2xl font-semibold text-ink-950">{count}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <PlanModal
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSaved={invalidate}
        open={createOpen}
      />
      <PlanModal
        mode="edit"
        onClose={() => setEditingPlan(null)}
        onSaved={invalidate}
        open={Boolean(editingPlan)}
        plan={editingPlan}
      />
      <ServiceConfirmModal
        confirmLabel={toggleTarget?.isActive ? 'Nofaol qilish' : 'Faollashtirish'}
        message={`${toggleTarget?.name ?? 'Tarif'} holatini o'zgartirishni tasdiqlaysizmi?`}
        onCancel={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) toggleMutation.mutate(toggleTarget);
        }}
        open={Boolean(toggleTarget)}
        pending={toggleMutation.isPending}
        title="Tarif holati"
        tone="warning"
      />
    </div>
  );
}

function PlanModal({
  open,
  mode,
  plan,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: 'create' | 'edit';
  plan?: PlatformPlan | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [values, setValues] = useState<PlanFormValues>(emptyValues);
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const mutation = useMutation({
    mutationFn: (body: UpsertPlatformPlanBody & { code: string }) =>
      mode === 'create'
        ? apiClient.platformPlans.create(body)
        : apiClient.platformPlans.update(plan?.code ?? body.code, {
            name: body.name,
            description: body.description,
            maxBranches: body.maxBranches,
            maxUsers: body.maxUsers,
            features: body.features,
            isActive: body.isActive,
          }),
    onSuccess: async () => {
      toast.success({ title: mode === 'create' ? 'Tarif yaratildi.' : 'Tarif yangilandi.' });
      onClose();
      await onSaved();
    },
    onError: (error) => {
      const apiErrors = (error as { details?: { errors?: PlanFormErrors } }).details?.errors;
      setErrors(apiErrors ?? { form: "Tarifni saqlab bo'lmadi." });
      if (!apiErrors) toast.error({ title: "Tarifni saqlab bo'lmadi." });
    },
  });

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setValues(
      plan
        ? {
            code: plan.code,
            name: plan.name,
            description: plan.description,
            maxBranches: plan.maxBranches,
            maxUsers: plan.maxUsers,
            features: plan.features,
            featuresText: plan.features.join('\n'),
            isActive: plan.isActive,
          }
        : emptyValues,
    );
  }, [open, plan]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values, mode);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    mutation.mutate({
      ...values,
      features: values.featuresText
        .split('\n')
        .map((feature) => feature.trim())
        .filter(Boolean),
    });
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Modal oynani yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="scrollbar-hidden relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">
              {mode === 'create' ? 'Tarif yaratish' : 'Tarifni tahrirlash'}
            </h2>
            <p className="mt-1 text-sm text-ink-500">Limitlar va featurelar backendda saqlanadi.</p>
          </div>
          <button aria-label="Modal oynani yopish" className="flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50" onClick={onClose} type="button">
            <X aria-hidden="true" size={18} />
          </button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field disabled={mode === 'edit'} error={errors.code} label="Kod" onChange={(value) => setValues((current) => ({ ...current, code: value.toUpperCase() }))} value={values.code} />
            <Field error={errors.name} label="Nomi" onChange={(value) => setValues((current) => ({ ...current, name: value }))} value={values.name} />
            <Field error={errors.maxBranches} label="Filial limit" onChange={(value) => setValues((current) => ({ ...current, maxBranches: Number(value) }))} type="number" value={String(values.maxBranches)} />
            <Field error={errors.maxUsers} label="User limit" onChange={(value) => setValues((current) => ({ ...current, maxUsers: Number(value) }))} type="number" value={String(values.maxUsers)} />
          </div>
          <TextArea error={errors.description} label="Tavsif" onChange={(value) => setValues((current) => ({ ...current, description: value }))} value={values.description} />
          <TextArea error={errors.featuresText} label="Featurelar" onChange={(value) => setValues((current) => ({ ...current, featuresText: value }))} value={values.featuresText} />
          <label className="flex items-center gap-2 text-sm font-medium text-ink-700">
            <input checked={Boolean(values.isActive)} onChange={(event) => setValues((current) => ({ ...current, isActive: event.target.checked }))} type="checkbox" />
            Tarif faol
          </label>
          {errors.form ? <p className="text-sm font-semibold text-petal-700">{errors.form}</p> : null}
          <div className="flex justify-end gap-2">
            <button className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50" onClick={onClose} type="button">
              Bekor qilish
            </button>
            <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70" disabled={mutation.isPending} type="submit">
              {mutation.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  error,
  type = 'text',
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  type?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <input
        className={`mt-2 h-10 w-full rounded-md border bg-ink-50 px-3 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 disabled:opacity-70 ${error ? 'border-petal-600' : 'border-ink-200'}`}
        disabled={disabled}
        min={type === 'number' ? 1 : undefined}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
      {error ? <span className="mt-2 block text-sm text-petal-700">{error}</span> : null}
    </label>
  );
}

function TextArea({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <textarea
        className={`mt-2 min-h-24 w-full rounded-md border bg-ink-50 px-3 py-2 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${error ? 'border-petal-600' : 'border-ink-200'}`}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
      {error ? <span className="mt-2 block text-sm text-petal-700">{error}</span> : null}
      {label === 'Featurelar' ? (
        <span className="mt-1 block text-xs text-ink-500">Har bir feature alohida qatorda.</span>
      ) : null}
    </label>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-3">
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 break-all font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function PlansSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <section className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div className="h-80 animate-pulse rounded-md bg-ink-100" key={index} />
        ))}
      </section>
      <div className="h-32 animate-pulse rounded-md bg-ink-100" />
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-6 text-center shadow-sm">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#cbd9ce] text-ink-500">
        <CreditCard aria-hidden="true" size={22} />
      </span>
      <p className="mt-3 font-semibold text-ink-950">Tariflar topilmadi.</p>
      <p className="mt-1 text-sm text-ink-500">Yangi tarif yaratib boshqarishni boshlang.</p>
    </section>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-6 text-center shadow-sm">
      <p className="font-semibold text-petal-700">Tariflarni yuklab bo'lmadi.</p>
      <button className="mt-4 h-10 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50" onClick={onRetry} type="button">
        Qayta urinish
      </button>
    </section>
  );
}

function validate(values: PlanFormValues, mode: 'create' | 'edit') {
  const errors: PlanFormErrors = {};
  if (mode === 'create' && !/^[A-Z0-9_]{2,64}$/.test(values.code)) {
    errors.code = "Kod katta harf, raqam va '_' dan iborat bo'lsin.";
  }
  if (!values.name.trim()) errors.name = 'Tarif nomini kiriting.';
  if (!values.description.trim()) errors.description = 'Tarif tavsifini kiriting.';
  if (!Number.isFinite(values.maxBranches) || values.maxBranches < 1) {
    errors.maxBranches = "Filial limit kamida 1 bo'lsin.";
  }
  if (!Number.isFinite(values.maxUsers) || values.maxUsers < 1) {
    errors.maxUsers = "User limit kamida 1 bo'lsin.";
  }
  return errors;
}
