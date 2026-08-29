import type {
  Customer,
  CustomerInput,
  CustomerStatus,
  ListCustomersQuery,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Eye,
  MoreVertical,
  Pencil,
  RotateCcw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState, type ReactNode } from 'react';
import { CrmConfirmModal } from '../../components/app/CrmConfirmModal';
import { useToast } from '../../components/notifications/ToastProvider';
import { apiClient } from '../../lib/api-client';
import { useCurrentShop } from '../../lib/current-shop';

const statusOptions: Array<{ label: string; value: CustomerStatus }> = [
  { label: 'Faol', value: 'ACTIVE' },
  { label: 'Arxivlangan', value: 'ARCHIVED' },
];

const sortOptions: Array<{ label: string; value: string }> = [
  { label: 'Yangi yaratilgan', value: 'createdAt:desc' },
  { label: 'Eski yaratilgan', value: 'createdAt:asc' },
  { label: 'Ism A-Z', value: 'name:asc' },
  { label: 'Ism Z-A', value: 'name:desc' },
  { label: 'Yaqinda yangilangan', value: 'updatedAt:desc' },
];

const emptyForm: CustomerFormValues = {
  name: '',
  phone: '',
  secondaryPhone: '',
  address: '',
  birthday: '',
  note: '',
};

type CustomerFormValues = {
  name: string;
  phone: string;
  secondaryPhone: string;
  address: string;
  birthday: string;
  note: string;
};

type FieldErrors = Partial<Record<keyof CustomerFormValues, string>>;
type ModalState =
  | { type: 'create' }
  | { type: 'edit'; customer: Customer }
  | { type: 'detail'; customer: Customer }
  | null;
type ConfirmState = { type: 'archive' | 'restore'; customer: Customer } | null;

export function CustomersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const canCreate = permissions.includes('customers.create');
  const canUpdate = permissions.includes('customers.update');
  const canArchive = permissions.includes('customers.archive');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState<CustomerStatus>('ACTIVE');
  const [sort, setSort] = useState('createdAt:desc');
  const [modal, setModal] = useState<ModalState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [q]);

  const [sortBy, sortOrder] = sort.split(':') as [
    NonNullable<ListCustomersQuery['sortBy']>,
    NonNullable<ListCustomersQuery['sortOrder']>,
  ];
  const query: ListCustomersQuery = {
    page,
    limit: 20,
    q: debouncedQ || undefined,
    status,
    sortBy,
    sortOrder,
  };
  const customersQuery = useQuery({
    queryKey: ['customers', query],
    queryFn: () => apiClient.customers.list(query),
  });
  const archiveMutation = useMutation({
    mutationFn: (customer: Customer) => apiClient.customers.archive(customer.id),
    onSuccess: async () => {
      setConfirm(null);
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success({ title: 'Mijoz arxivlandi.' });
    },
    onError: () => toast.error({ title: 'Mijozni arxivlashda xatolik yuz berdi.' }),
  });
  const restoreMutation = useMutation({
    mutationFn: (customer: Customer) => apiClient.customers.restore(customer.id),
    onSuccess: async () => {
      setConfirm(null);
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success({ title: 'Mijoz tiklandi.' });
    },
    onError: (error) => {
      toast.error({ title: 'Mijozni tiklashda xatolik yuz berdi.' });
      console.error(error);
    },
  });

  const customers = customersQuery.data?.items ?? [];
  const isFiltered = Boolean(debouncedQ || status !== 'ACTIVE');

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            CRM customers
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink-950">Mijozlar</h1>
        </div>
        {canCreate ? (
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
            onClick={() => setModal({ type: 'create' })}
            type="button"
          >
            <UserPlus aria-hidden="true" size={18} />
            Yangi mijoz
          </button>
        ) : null}
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-3 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_180px_220px]">
          <label className="relative block">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" size={17} />
            <input
              className="h-10 w-full rounded-md border border-ink-200 bg-[#f8faf7] pl-9 pr-3 text-sm outline-none focus:border-brand-700"
              onChange={(event) => setQ(event.target.value)}
              placeholder="Qidirish..."
              value={q}
            />
          </label>
          <select
            className="h-10 rounded-md border border-ink-200 bg-[#f8faf7] px-3 text-sm outline-none focus:border-brand-700"
            onChange={(event) => {
              setStatus(event.target.value as CustomerStatus);
              setPage(1);
            }}
            value={status}
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-ink-200 bg-[#f8faf7] px-3 text-sm outline-none focus:border-brand-700"
            onChange={(event) => setSort(event.target.value)}
            value={sort}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {customersQuery.isLoading ? <CustomersSkeleton /> : null}
      {customersQuery.isError ? <CustomersError onRetry={() => customersQuery.refetch()} /> : null}
      {!customersQuery.isLoading && !customersQuery.isError && customers.length === 0 ? (
        <CustomersEmpty canCreate={canCreate} isFiltered={isFiltered} onCreate={() => setModal({ type: 'create' })} />
      ) : null}
      {customers.length > 0 ? (
        <CustomersList
          canArchive={canArchive}
          canUpdate={canUpdate}
          customers={customers}
          onArchive={(customer) => setConfirm({ type: 'archive', customer })}
          onDetail={(customer) => setModal({ type: 'detail', customer })}
          onEdit={(customer) => setModal({ type: 'edit', customer })}
          onRestore={(customer) => setConfirm({ type: 'restore', customer })}
        />
      ) : null}
      {customersQuery.data ? (
        <Pagination
          page={customersQuery.data.pagination.page}
          totalPages={customersQuery.data.pagination.totalPages}
          onPage={setPage}
        />
      ) : null}

      {modal?.type === 'create' || modal?.type === 'edit' ? (
        <CustomerFormModal
          customer={modal.type === 'edit' ? modal.customer : undefined}
          mode={modal.type}
          onClose={() => setModal(null)}
          onSaved={async (message) => {
            setModal(null);
            await queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success({ title: message });
          }}
        />
      ) : null}
      {modal?.type === 'detail' ? (
        <CustomerDetailModal customer={modal.customer} onClose={() => setModal(null)} />
      ) : null}
      <CrmConfirmModal
        confirmLabel={confirm?.type === 'restore' ? 'Tiklash' : 'Arxivlash'}
        message={
          confirm
            ? confirm.type === 'restore'
              ? `"${confirm.customer.name}" mijozini faol holatga qaytarasiz.`
              : `"${confirm.customer.name}" mijozini arxivlamoqchimisiz? Mijoz o'chirilmaydi va uning kelajakdagi tarixiy ma'lumotlari saqlanadi.`
            : ''
        }
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.type === 'restore') restoreMutation.mutate(confirm.customer);
          else archiveMutation.mutate(confirm.customer);
        }}
        open={Boolean(confirm)}
        pending={archiveMutation.isPending || restoreMutation.isPending}
        title={confirm?.type === 'restore' ? 'Mijozni tiklash' : 'Mijozni arxivlash'}
      />
    </div>
  );
}

function CustomersList({
  customers,
  canUpdate,
  canArchive,
  onDetail,
  onEdit,
  onArchive,
  onRestore,
}: {
  customers: Customer[];
  canUpdate: boolean;
  canArchive: boolean;
  onDetail: (customer: Customer) => void;
  onEdit: (customer: Customer) => void;
  onArchive: (customer: Customer) => void;
  onRestore: (customer: Customer) => void;
}) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="border-b border-ink-200 text-xs uppercase text-ink-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Mijoz</th>
              <th className="px-4 py-3 font-semibold">Telefon</th>
              <th className="px-4 py-3 font-semibold">Manzil</th>
              <th className="px-4 py-3 font-semibold">Buyurtmalar</th>
              <th className="px-4 py-3 font-semibold">Qarzdorlik</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Amallar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200">
            {customers.map((customer) => (
              <tr className="hover:bg-[#eef3ed]" key={customer.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink-950">{customer.name}</p>
                  <p className="mt-1 text-xs text-ink-500">
                    {customer.birthday ? formatDate(customer.birthday) : "Tug'ilgan kun yoq"}
                  </p>
                </td>
                <td className="px-4 py-3 text-ink-600">
                  <p>{formatPhone(customer.phone)}</p>
                  {customer.secondaryPhone ? (
                    <p className="mt-1 text-xs text-ink-500">{formatPhone(customer.secondaryPhone)}</p>
                  ) : null}
                </td>
                <td className="max-w-[220px] truncate px-4 py-3 text-ink-600">{customer.address || '-'}</td>
                <td className="px-4 py-3 text-ink-600">{customer.summary.totalOrders}</td>
                <td className="px-4 py-3 text-ink-600">{formatMoney(customer.summary.totalDebt)} so'm</td>
                <td className="px-4 py-3"><StatusBadge status={customer.status} /></td>
                <td className="px-4 py-3">
                  <CustomerActions
                    canArchive={canArchive}
                    canUpdate={canUpdate}
                    customer={customer}
                    onArchive={onArchive}
                    onDetail={onDetail}
                    onEdit={onEdit}
                    onRestore={onRestore}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 p-3 lg:hidden">
        {customers.map((customer) => (
          <article className="rounded-md border border-ink-200 bg-[#f8faf7] p-3" key={customer.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink-950">{customer.name}</p>
                <p className="mt-1 text-sm text-ink-600">{formatPhone(customer.phone)}</p>
                <div className="mt-4 grid gap-1 text-sm text-ink-600">
                  <p>Buyurtmalar: {customer.summary.totalOrders}</p>
                  <p>Qarzdorlik: {formatMoney(customer.summary.totalDebt)} so'm</p>
                </div>
              </div>
              <CustomerActions
                canArchive={canArchive}
                canUpdate={canUpdate}
                customer={customer}
                onArchive={onArchive}
                onDetail={onDetail}
                onEdit={onEdit}
                onRestore={onRestore}
              />
            </div>
            <div className="mt-3">
              <StatusBadge status={customer.status} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CustomerActions({
  customer,
  canUpdate,
  canArchive,
  onDetail,
  onEdit,
  onArchive,
  onRestore,
}: {
  customer: Customer;
  canUpdate: boolean;
  canArchive: boolean;
  onDetail: (customer: Customer) => void;
  onEdit: (customer: Customer) => void;
  onArchive: (customer: Customer) => void;
  onRestore: (customer: Customer) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button className="icon-button" title="Ko'rish" onClick={() => onDetail(customer)} type="button">
        <Eye aria-hidden="true" size={16} />
      </button>
      {canUpdate ? (
        <button className="icon-button" title="Tahrirlash" onClick={() => onEdit(customer)} type="button">
          <Pencil aria-hidden="true" size={16} />
        </button>
      ) : null}
      {canArchive && customer.status !== 'ARCHIVED' ? (
        <button className="icon-button" title="Arxivlash" onClick={() => onArchive(customer)} type="button">
          <Archive aria-hidden="true" size={16} />
        </button>
      ) : null}
      {canArchive && customer.status === 'ARCHIVED' ? (
        <button className="icon-button" title="Tiklash" onClick={() => onRestore(customer)} type="button">
          <RotateCcw aria-hidden="true" size={16} />
        </button>
      ) : null}
    </div>
  );
}

function CustomerFormModal({
  mode,
  customer,
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  customer?: Customer;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const toast = useToast();
  const [values, setValues] = useState<CustomerFormValues>(() => customerToForm(customer));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const createMutation = useMutation({
    mutationFn: (body: CustomerInput) => apiClient.customers.create(body),
    onSuccess: () => onSaved('Mijoz yaratildi.'),
    onError: (error) => {
      setFieldErrors(extractFieldErrors(error));
      toast.error({ title: 'Mijozni saqlashda xatolik yuz berdi.' });
    },
  });
  const updateMutation = useMutation({
    mutationFn: (body: CustomerInput) => apiClient.customers.update(customer?.id ?? '', body),
    onSuccess: () => onSaved("Mijoz ma'lumotlari yangilandi."),
    onError: (error) => {
      setFieldErrors(extractFieldErrors(error));
      toast.error({ title: 'Mijozni saqlashda xatolik yuz berdi.' });
    },
  });
  const pending = createMutation.isPending || updateMutation.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    const errors = validateForm(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const body: CustomerInput = {
      name: values.name.trim(),
      phone: values.phone,
      secondaryPhone: cleanOptional(values.secondaryPhone),
      address: cleanOptional(values.address),
      birthday: cleanOptional(values.birthday),
      note: cleanOptional(values.note),
    };

    if (mode === 'create') createMutation.mutate(body);
    else updateMutation.mutate(body);
  }

  function setValue<K extends keyof CustomerFormValues>(key: K, value: CustomerFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-ink-950">
            {mode === 'create' ? 'Yangi mijoz' : 'Mijozni tahrirlash'}
          </h2>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish">
            <X aria-hidden="true" size={17} />
          </button>
        </div>
        <form className="overflow-y-auto p-5 scrollbar-hidden" onSubmit={submit}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Ism" error={fieldErrors.name} required>
              <input className="field-input" value={values.name} onChange={(event) => setValue('name', event.target.value)} />
            </Field>
            <Field label="Telefon" error={fieldErrors.phone} required>
              <UzPhoneInput onChange={(value) => setValue('phone', value)} value={values.phone} />
            </Field>
            <Field label="Qo'shimcha telefon" error={fieldErrors.secondaryPhone}>
              <UzPhoneInput onChange={(value) => setValue('secondaryPhone', value)} value={values.secondaryPhone} />
            </Field>
            <Field label="Tug'ilgan kun" error={fieldErrors.birthday}>
              <input className="field-input" max={new Date().toISOString().slice(0, 10)} type="date" value={values.birthday} onChange={(event) => setValue('birthday', event.target.value)} />
            </Field>
            <div className="md:col-span-2">
              <Field label="Manzil" error={fieldErrors.address}>
                <input className="field-input" value={values.address} onChange={(event) => setValue('address', event.target.value)} />
              </Field>
            </div>
            <div className="md:col-span-2">
              <Field label="Izoh" error={fieldErrors.note}>
                <textarea className="field-input min-h-24 py-2" value={values.note} onChange={(event) => setValue('note', event.target.value)} />
              </Field>
            </div>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50" disabled={pending} onClick={onClose} type="button">
              Bekor qilish
            </button>
            <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-70" disabled={pending} type="submit">
              {pending ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CustomerDetailModal({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl scrollbar-hidden">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink-950">{customer.name}</h2>
            <p className="mt-1 text-sm text-ink-500">{formatPhone(customer.phone)}</p>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish">
            <X aria-hidden="true" size={17} />
          </button>
        </div>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <Info label="Telefon" value={formatPhone(customer.phone)} />
          <Info label="Qo'shimcha telefon" value={customer.secondaryPhone ? formatPhone(customer.secondaryPhone) : '-'} />
          <Info label="Manzil" value={customer.address || '-'} />
          <Info label="Tug'ilgan kun" value={customer.birthday ? formatDate(customer.birthday) : '-'} />
          <Info label="Status" value={customer.status} />
          <Info label="Created" value={new Date(customer.createdAt).toLocaleString('uz-UZ')} />
          <Info label="Updated" value={new Date(customer.updatedAt).toLocaleString('uz-UZ')} />
          <Info label="Izoh" value={customer.note || '-'} />
        </dl>
        <section className="mt-5 grid gap-3 sm:grid-cols-4">
          <Summary label="Jami buyurtmalar" value={String(customer.summary.totalOrders)} />
          <Summary label="Jami xarid" value={`${formatMoney(customer.summary.totalPurchases)} so'm`} />
          <Summary label="Jami qarz" value={`${formatMoney(customer.summary.totalDebt)} so'm`} />
          <Summary label="Oxirgi xarid" value={customer.summary.lastPurchaseAt ? formatDate(customer.summary.lastPurchaseAt) : '-'} />
        </section>
        <section className="mt-5 grid gap-3 md:grid-cols-2">
          {['Buyurtmalar', 'Savdolar', 'Qarzdorlik', "To'lovlar"].map((title) => (
            <div className="rounded-md border border-dashed border-ink-200 bg-[#f8faf7] p-4" key={title}>
              <p className="text-sm font-semibold text-ink-950">{title}</p>
              <p className="mt-2 text-sm text-ink-500">Hozircha ma'lumot yo'q.</p>
            </div>
          ))}
        </section>
      </section>
    </div>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-ink-700">{label}{required ? ' *' : ''}</span>
      <span className="mt-1 block">{children}</span>
      {error ? <span className="mt-1 block text-xs font-medium text-petal-700">{error}</span> : null}
    </label>
  );
}

function StatusBadge({ status }: { status: CustomerStatus }) {
  const className = status === 'ACTIVE' ? 'bg-brand-50 text-brand-800' : 'bg-ink-100 text-ink-700';
  return <span className={`rounded-md px-2 py-1 text-xs font-semibold ${className}`}>{status}</span>;
}

function CustomersSkeleton() {
  return <div className="h-80 animate-pulse rounded-md border border-ink-200 bg-[#dfe8df]" />;
}

function CustomersError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-5 text-sm text-petal-700">
      <p className="font-semibold">Mijozlarni yuklab bo'lmadi.</p>
      <button className="mt-3 rounded-md bg-petal-600 px-4 py-2 text-sm font-semibold text-white" onClick={onRetry} type="button">
        Qayta urinish
      </button>
    </section>
  );
}

function CustomersEmpty({ isFiltered, canCreate, onCreate }: { isFiltered: boolean; canCreate: boolean; onCreate: () => void }) {
  return (
    <section className="rounded-md border border-dashed border-ink-200 bg-[#dfe8df] p-8 text-center">
      <MoreVertical aria-hidden="true" className="mx-auto text-ink-500" size={24} />
      <h2 className="mt-3 text-lg font-semibold text-ink-950">
        {isFiltered ? "Qidiruv bo'yicha mijoz topilmadi." : 'Hozircha mijozlar mavjud emas.'}
      </h2>
      <p className="mt-1 text-sm text-ink-500">
        {isFiltered ? "Filterlarni o'zgartirib qayta urinib ko'ring." : "Birinchi mijozingizni qo'shing."}
      </p>
      {canCreate && !isFiltered ? (
        <button className="mt-5 rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800" onClick={onCreate} type="button">
          Yangi mijoz
        </button>
      ) : null}
    </section>
  );
}

function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-end gap-2">
      <button className="h-9 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 disabled:opacity-50" disabled={page <= 1} onClick={() => onPage(page - 1)} type="button">
        Oldingi
      </button>
      <span className="text-sm text-ink-600">{page} / {totalPages}</span>
      <button className="h-9 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 disabled:opacity-50" disabled={page >= totalPages} onClick={() => onPage(page + 1)} type="button">
        Keyingi
      </button>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-200 bg-[#f8faf7] p-3">
      <dt className="text-xs font-semibold uppercase text-ink-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-ink-950">{value}</dd>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-200 bg-[#f8faf7] p-3">
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-2 text-lg font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function customerToForm(customer?: Customer): CustomerFormValues {
  if (!customer) return emptyForm;

  return {
    name: customer.name,
    phone: formatPhone(customer.phone),
    secondaryPhone: customer.secondaryPhone ? formatPhone(customer.secondaryPhone) : '',
    address: customer.address ?? '',
    birthday: customer.birthday ?? '',
    note: customer.note ?? '',
  };
}

function validateForm(values: CustomerFormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name.trim()) errors.name = 'Ismni kiriting.';
  if (!normalizeUzPhone(values.phone)) errors.phone = "Telefon raqamni to'g'ri kiriting.";
  if (values.secondaryPhone.trim() && !normalizeUzPhone(values.secondaryPhone)) {
    errors.secondaryPhone = "Telefon raqamni to'g'ri kiriting.";
  }
  if (values.birthday && new Date(values.birthday) > new Date()) {
    errors.birthday = "Tug'ilgan kun kelajakda bo'lmasin.";
  }
  return errors;
}

function extractFieldErrors(error: unknown): FieldErrors {
  const details = (error as { details?: { errors?: Record<string, string> } }).details;
  return details?.errors ?? {};
}

function cleanOptional(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function UzPhoneInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const localValue = uzPhoneLocalDigits(value);

  return (
    <div className="flex h-10 items-center rounded-md border border-ink-200 bg-[#f8faf7] text-sm text-ink-950 focus-within:border-brand-700">
      <span className="px-3 font-semibold">+998</span>
      <input
        className="h-full min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-ink-500"
        inputMode="numeric"
        maxLength={9}
        onChange={(event) => {
          const next = uzPhoneLocalDigits(event.target.value);
          onChange(next ? `+998${next}` : '');
        }}
        placeholder="901234567"
        value={localValue}
      />
    </div>
  );
}

function uzPhoneLocalDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  return local.slice(0, 9);
}

function normalizeUzPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  const normalized = digits.length === 9 ? `998${digits}` : digits;
  return normalized.startsWith('998') && normalized.length === 12 ? `+${normalized}` : '';
}

function formatPhone(value: string) {
  const normalized = normalizeUzPhone(value) || value;
  const digits = normalized.replace(/\D/g, '');
  if (digits.length !== 12 || !digits.startsWith('998')) return value;
  return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`;
}

function formatMoney(value: string) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return new Intl.NumberFormat('uz-UZ').format(numeric);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('uz-UZ');
}
