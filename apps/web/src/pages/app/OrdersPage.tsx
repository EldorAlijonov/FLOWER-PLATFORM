import type {
  CreateOrderInput,
  Customer,
  FulfillmentType,
  ListOrdersQuery,
  Order,
  OrderStatus,
  Product,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  Eye,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CrmConfirmModal } from '../../components/app/CrmConfirmModal';
import { useToast } from '../../components/notifications/ToastProvider';
import { apiClient } from '../../lib/api-client';
import { useCurrentShop } from '../../lib/current-shop';

const statuses: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'COMPLETED',
  'CANCELLED',
];

const statusActionLabels: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Tasdiqlash',
  PREPARING: 'Tayyorlashni boshlash',
  READY: 'Tayyor',
  OUT_FOR_DELIVERY: 'Yetkazishga chiqarish',
  COMPLETED: 'Yakunlash',
  CANCELLED: 'Bekor qilish',
};

type OrderFormValues = {
  customerId: string;
  scheduledDate: string;
  scheduledTime: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string;
  discount: string;
  paidAmount: string;
  note: string;
  items: Array<{ productId: string; quantity: string; unitPrice: string; note: string }>;
};

const emptyForm: OrderFormValues = {
  customerId: '',
  scheduledDate: '',
  scheduledTime: '',
  fulfillmentType: 'PICKUP',
  deliveryAddress: '',
  discount: '',
  paidAmount: '',
  note: '',
  items: [{ productId: '', quantity: '1', unitPrice: '', note: '' }],
};

type FieldErrors = Partial<Record<keyof OrderFormValues | 'items', string>>;

export function OrdersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const canCreate = permissions.includes('orders.create');
  const canUpdate = permissions.includes('orders.update');
  const canChangeStatus = permissions.includes('orders.change_status');
  const canCancel = permissions.includes('orders.cancel');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [modal, setModal] = useState<'create' | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [q]);

  const query: ListOrdersQuery = {
    page,
    limit: 20,
    q: debouncedQ || undefined,
    status: (status || undefined) as OrderStatus | undefined,
    fulfillmentType: (fulfillmentType || undefined) as FulfillmentType | undefined,
    from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
    sortBy: 'scheduledAt',
    sortOrder: 'asc',
  };
  const ordersQuery = useQuery({
    queryKey: ['orders', query],
    queryFn: () => apiClient.orders.list(query),
  });
  const detailQuery = useQuery({
    queryKey: ['orders', detailId],
    queryFn: () => apiClient.orders.get(detailId ?? ''),
    enabled: Boolean(detailId),
  });
  const statusMutation = useMutation({
    mutationFn: ({ order, next }: { order: Order; next: OrderStatus }) =>
      apiClient.orders.changeStatus(order.id, next),
    onSuccess: async () => {
      await invalidateOrders(queryClient);
      toast.success({ title: 'Status yangilandi.' });
    },
    onError: () => toast.error({ title: 'Statusni yangilashda xatolik yuz berdi.' }),
  });
  const cancelMutation = useMutation({
    mutationFn: (order: Order) => apiClient.orders.cancel(order.id),
    onSuccess: async () => {
      setCancelOrder(null);
      await invalidateOrders(queryClient);
      toast.success({ title: 'Buyurtma bekor qilindi.' });
    },
    onError: () => toast.error({ title: 'Buyurtmani bekor qilishda xatolik yuz berdi.' }),
  });

  const orders = ordersQuery.data?.items ?? [];
  const isFiltered = Boolean(debouncedQ || status || fulfillmentType || from || to);

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            CRM orders
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink-950">Buyurtmalar</h1>
        </div>
        {canCreate ? (
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
            onClick={() => setModal('create')}
            type="button"
          >
            <PackagePlus aria-hidden="true" size={18} />
            Yangi buyurtma
          </button>
        ) : null}
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-3 shadow-sm">
        <div className="grid gap-3 xl:grid-cols-[1fr_170px_150px_150px_150px]">
          <label className="relative block">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" size={17} />
            <input className="field-input pl-9" onChange={(event) => setQ(event.target.value)} placeholder="Qidirish..." value={q} />
          </label>
          <select className="field-input" onChange={(event) => setStatus(event.target.value)} value={status}>
            <option value="">Barcha statuslar</option>
            {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <input className="field-input" onChange={(event) => setFrom(event.target.value)} type="date" value={from} />
          <input className="field-input" onChange={(event) => setTo(event.target.value)} type="date" value={to} />
          <select className="field-input" onChange={(event) => setFulfillmentType(event.target.value)} value={fulfillmentType}>
            <option value="">Barcha turlar</option>
            <option value="PICKUP">PICKUP</option>
            <option value="DELIVERY">DELIVERY</option>
          </select>
        </div>
      </section>

      {ordersQuery.isLoading ? <OrdersSkeleton /> : null}
      {ordersQuery.isError ? <OrdersError onRetry={() => ordersQuery.refetch()} /> : null}
      {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 ? (
        <OrdersEmpty canCreate={canCreate} isFiltered={isFiltered} onCreate={() => setModal('create')} />
      ) : null}
      {orders.length > 0 ? (
        <OrdersList
          canCancel={canCancel}
          canChangeStatus={canChangeStatus}
          orders={orders}
          onCancel={setCancelOrder}
          onDetail={(order) => setDetailId(order.id)}
          onStatus={(order, next) => statusMutation.mutate({ order, next })}
        />
      ) : null}
      {ordersQuery.data ? (
        <Pagination page={ordersQuery.data.pagination.page} totalPages={ordersQuery.data.pagination.totalPages} onPage={setPage} />
      ) : null}

      {modal === 'create' ? (
        <OrderFormModal
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            await invalidateOrders(queryClient);
            toast.success({ title: 'Buyurtma yaratildi.' });
          }}
        />
      ) : null}
      {detailId && detailQuery.data ? (
        <OrderDetailModal
          canCancel={canCancel}
          canChangeStatus={canChangeStatus}
          canUpdate={canUpdate}
          onCancel={setCancelOrder}
          onClose={() => setDetailId(null)}
          onStatus={(order, next) => statusMutation.mutate({ order, next })}
          order={detailQuery.data}
        />
      ) : null}
      <CrmConfirmModal
        confirmLabel="Bekor qilish"
        message="Ushbu buyurtmani bekor qilmoqchimisiz?"
        onCancel={() => setCancelOrder(null)}
        onConfirm={() => cancelOrder && cancelMutation.mutate(cancelOrder)}
        open={Boolean(cancelOrder)}
        pending={cancelMutation.isPending}
        title="Buyurtmani bekor qilish"
      />
    </div>
  );
}

function OrdersList({
  orders,
  canChangeStatus,
  canCancel,
  onDetail,
  onStatus,
  onCancel,
}: {
  orders: Order[];
  canChangeStatus: boolean;
  canCancel: boolean;
  onDetail: (order: Order) => void;
  onStatus: (order: Order, next: OrderStatus) => void;
  onCancel: (order: Order) => void;
}) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="border-b border-ink-200 text-xs uppercase text-ink-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Buyurtma №</th>
              <th className="px-4 py-3 font-semibold">Mijoz</th>
              <th className="px-4 py-3 font-semibold">Muddat</th>
              <th className="px-4 py-3 font-semibold">Summa</th>
              <th className="px-4 py-3 font-semibold">To'langan</th>
              <th className="px-4 py-3 font-semibold">Qoldiq</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Turi</th>
              <th className="px-4 py-3 text-right font-semibold">Amallar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200">
            {orders.map((order) => (
              <tr className="hover:bg-[#eef3ed]" key={order.id}>
                <td className="px-4 py-3 font-semibold text-ink-950">{order.orderNumber}</td>
                <td className="px-4 py-3 text-ink-600">{order.customer?.name ?? 'Walk-in'}</td>
                <td className="px-4 py-3 text-ink-600">{formatDateTime(order.scheduledAt)}</td>
                <td className="px-4 py-3 font-semibold text-ink-950">{formatMoney(order.total)} so'm</td>
                <td className="px-4 py-3 text-ink-600">{formatMoney(order.paidAmount)} so'm</td>
                <td className="px-4 py-3 text-ink-600">{formatMoney(order.remainingAmount)} so'm</td>
                <td className="px-4 py-3"><StatusBadge status={order.status} /></td>
                <td className="px-4 py-3 text-ink-600">{order.fulfillmentType}</td>
                <td className="px-4 py-3">
                  <OrderActions canCancel={canCancel} canChangeStatus={canChangeStatus} order={order} onCancel={onCancel} onDetail={onDetail} onStatus={onStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 p-3 lg:hidden">
        {orders.map((order) => (
          <article className="rounded-md border border-ink-200 bg-[#f8faf7] p-3" key={order.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink-950">{order.orderNumber}</p>
                <p className="mt-1 truncate text-sm text-ink-600">{order.customer?.name ?? 'Walk-in'}</p>
                <p className="mt-3 text-sm text-ink-600">{formatDateTime(order.scheduledAt)}</p>
                <p className="mt-3 text-lg font-semibold text-ink-950">{formatMoney(order.total)} so'm</p>
                <p className="mt-1 text-sm text-ink-600">Qoldiq: {formatMoney(order.remainingAmount)} so'm</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusBadge status={order.status} />
                  <span className="rounded-md bg-[#cbd9ce] px-2 py-1 text-xs font-semibold text-ink-700">{order.fulfillmentType}</span>
                </div>
              </div>
              <OrderActions canCancel={canCancel} canChangeStatus={canChangeStatus} order={order} onCancel={onCancel} onDetail={onDetail} onStatus={onStatus} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function OrderActions({
  order,
  canChangeStatus,
  canCancel,
  onDetail,
  onStatus,
  onCancel,
}: {
  order: Order;
  canChangeStatus: boolean;
  canCancel: boolean;
  onDetail: (order: Order) => void;
  onStatus: (order: Order, next: OrderStatus) => void;
  onCancel: (order: Order) => void;
}) {
  const nextStatuses = order.allowedTransitions.filter((item) => item !== 'CANCELLED');
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <button className="icon-button" title="Ko'rish" onClick={() => onDetail(order)} type="button">
        <Eye aria-hidden="true" size={16} />
      </button>
      {canChangeStatus && nextStatuses[0] ? (
        <button className="h-8 rounded-md border border-ink-200 px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50" onClick={() => onStatus(order, nextStatuses[0])} type="button">
          {statusActionLabels[nextStatuses[0]]}
        </button>
      ) : null}
      {canCancel && order.allowedTransitions.includes('CANCELLED') ? (
        <button className="icon-button text-petal-700" title="Bekor qilish" onClick={() => onCancel(order)} type="button">
          <Trash2 aria-hidden="true" size={16} />
        </button>
      ) : null}
    </div>
  );
}

function OrderFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [values, setValues] = useState<OrderFormValues>(() => defaultOrderForm());
  const [errors, setErrors] = useState<FieldErrors>({});
  const customersQuery = useQuery({
    queryKey: ['customers', 'order-select'],
    queryFn: () => apiClient.customers.list({ limit: 100, status: 'ACTIVE' }),
  });
  const productsQuery = useQuery({
    queryKey: ['products', 'order-select'],
    queryFn: () => apiClient.products.list({ limit: 100, status: 'ACTIVE', sortBy: 'name', sortOrder: 'asc' }),
  });
  const createMutation = useMutation({
    mutationFn: (body: CreateOrderInput) => apiClient.orders.create(body),
    onSuccess: onSaved,
    onError: (error) => {
      setErrors(extractFieldErrors(error));
      toast.error({ title: 'Buyurtmani yaratishda xatolik yuz berdi.' });
    },
  });
  const customers = customersQuery.data?.items ?? [];
  const products = productsQuery.data?.items ?? [];
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const preview = calculatePreview(values);

  function setValue<K extends keyof OrderFormValues>(key: K, value: OrderFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function setItem(index: number, patch: Partial<OrderFormValues['items'][number]>) {
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        const next = { ...item, ...patch };
        if (patch.productId) {
          const product = productById.get(patch.productId);
          if (product) next.unitPrice = product.salePrice;
        }
        return next;
      }),
    }));
    setErrors((current) => ({ ...current, items: undefined }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateOrder(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    createMutation.mutate({
      customerId: values.customerId || null,
      fulfillmentType: values.fulfillmentType,
      scheduledAt: new Date(`${values.scheduledDate}T${values.scheduledTime}`).toISOString(),
      deliveryAddress: cleanOptional(values.deliveryAddress),
      discount: normalizeMoney(values.discount) || '0',
      paidAmount: normalizeMoney(values.paidAmount) || '0',
      note: cleanOptional(values.note),
      items: values.items.map((item) => ({
        productId: item.productId,
        quantity: normalizeMoney(item.quantity),
        unitPrice: normalizeMoney(item.unitPrice),
        note: cleanOptional(item.note),
      })),
    });
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative flex max-h-[92vh] w-full max-w-5xl flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-ink-950">Yangi buyurtma</h2>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish"><X aria-hidden="true" size={17} /></button>
        </div>
        <form className="overflow-y-auto p-5 scrollbar-hidden" onSubmit={submit}>
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <div className="space-y-4">
              <Field label="Mijoz" error={errors.customerId}>
                <select className="field-input" value={values.customerId} onChange={(event) => setValue('customerId', event.target.value)}>
                  <option value="">Walk-in / tanlanmagan</option>
                  {customers.map((customer: Customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}
                </select>
              </Field>
              <section className="rounded-md border border-ink-200 bg-[#f8faf7] p-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-ink-950">Mahsulotlar</h3>
                  <button className="inline-flex h-8 items-center gap-1 rounded-md border border-ink-200 px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50" onClick={() => setValue('items', [...values.items, { productId: '', quantity: '1', unitPrice: '', note: '' }])} type="button">
                    <Plus aria-hidden="true" size={14} /> Mahsulot
                  </button>
                </div>
                {errors.items ? <p className="mt-2 text-xs font-medium text-petal-700">{errors.items}</p> : null}
                <div className="mt-3 space-y-3">
                  {values.items.map((item, index) => (
                    <div className="grid gap-2 rounded-md border border-ink-200 bg-[#dfe8df] p-3 md:grid-cols-[1fr_90px_130px_auto]" key={index}>
                      <select className="field-input" value={item.productId} onChange={(event) => setItem(index, { productId: event.target.value })}>
                        <option value="">Mahsulot tanlang</option>
                        {products.map((product: Product) => <option key={product.id} value={product.id}>{product.name} · {formatMoney(product.salePrice)} so'm</option>)}
                      </select>
                      <input className="field-input" inputMode="decimal" value={item.quantity} onChange={(event) => setItem(index, { quantity: formatMoneyInput(event.target.value) })} placeholder="Miqdor" />
                      <input className="field-input" inputMode="decimal" value={formatMoneyInput(item.unitPrice)} onChange={(event) => setItem(index, { unitPrice: formatMoneyInput(event.target.value) })} placeholder="Narx" />
                      <button className="icon-button text-petal-700" disabled={values.items.length === 1} onClick={() => setValue('items', values.items.filter((_, itemIndex) => itemIndex !== index))} type="button" title="O'chirish">
                        <Trash2 aria-hidden="true" size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Sana" error={errors.scheduledDate} required>
                  <input className="field-input" min={new Date().toISOString().slice(0, 10)} type="date" value={values.scheduledDate} onChange={(event) => setValue('scheduledDate', event.target.value)} />
                </Field>
                <Field label="Vaqt" error={errors.scheduledTime} required>
                  <input className="field-input" type="time" value={values.scheduledTime} onChange={(event) => setValue('scheduledTime', event.target.value)} />
                </Field>
                <Field label="Turi" error={errors.fulfillmentType} required>
                  <select className="field-input" value={values.fulfillmentType} onChange={(event) => setValue('fulfillmentType', event.target.value as FulfillmentType)}>
                    <option value="PICKUP">Pickup</option>
                    <option value="DELIVERY">Delivery</option>
                  </select>
                </Field>
                <Field label="Yetkazish manzili" error={errors.deliveryAddress}>
                  <input className="field-input" disabled={values.fulfillmentType !== 'DELIVERY'} value={values.deliveryAddress} onChange={(event) => setValue('deliveryAddress', event.target.value)} />
                </Field>
                <Field label="Chegirma" error={errors.discount}>
                  <input className="field-input" inputMode="decimal" value={values.discount} onChange={(event) => setValue('discount', formatMoneyInput(event.target.value))} />
                </Field>
                <Field label="Oldindan to'lov" error={errors.paidAmount}>
                  <input className="field-input" inputMode="decimal" value={values.paidAmount} onChange={(event) => setValue('paidAmount', formatMoneyInput(event.target.value))} />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Izoh" error={errors.note}>
                    <textarea className="field-input min-h-24 py-2" value={values.note} onChange={(event) => setValue('note', event.target.value)} />
                  </Field>
                </div>
              </div>
            </div>
            <aside className="h-fit rounded-md border border-ink-200 bg-[#f8faf7] p-4">
              <h3 className="text-sm font-semibold text-ink-950">Hisob</h3>
              <MoneyLine label="Subtotal" value={preview.subtotal} />
              <MoneyLine label="Chegirma" value={preview.discount} />
              <MoneyLine label="Total" value={preview.total} strong />
              <MoneyLine label="To'langan" value={preview.paid} />
              <MoneyLine label="Qoldiq" value={preview.remaining} strong />
            </aside>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50" disabled={createMutation.isPending} onClick={onClose} type="button">Bekor qilish</button>
            <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-70" disabled={createMutation.isPending} type="submit">
              {createMutation.isPending ? 'Yaratilmoqda...' : 'Buyurtmani yaratish'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function OrderDetailModal({
  order,
  canChangeStatus,
  canCancel,
  onClose,
  onStatus,
  onCancel,
}: {
  order: Order;
  canUpdate: boolean;
  canChangeStatus: boolean;
  canCancel: boolean;
  onClose: () => void;
  onStatus: (order: Order, next: OrderStatus) => void;
  onCancel: (order: Order) => void;
}) {
  const flow: OrderStatus[] = order.fulfillmentType === 'DELIVERY'
    ? ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED']
    : ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl scrollbar-hidden">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink-950">{order.orderNumber}</h2>
            <p className="mt-1 text-sm text-ink-500">{order.customer?.name ?? 'Walk-in'} · {formatDateTime(order.scheduledAt)}</p>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish"><X aria-hidden="true" size={17} /></button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <StatusBadge status={order.status} />
          <span className="rounded-md bg-[#cbd9ce] px-2 py-1 text-xs font-semibold text-ink-700">{order.fulfillmentType}</span>
        </div>
        <section className="mt-5 rounded-md border border-ink-200 bg-[#f8faf7] p-4">
          <h3 className="text-sm font-semibold text-ink-950">Status timeline</h3>
          {order.status === 'CANCELLED' ? (
            <p className="mt-3 text-sm font-semibold text-petal-700">CANCELLED</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-5">
              {flow.map((item) => <TimelineStep active={item === order.status} done={flow.indexOf(item) < flow.indexOf(order.status)} key={item} label={item} />)}
            </div>
          )}
        </section>
        <section className="mt-5 rounded-md border border-ink-200 bg-[#f8faf7]">
          <div className="border-b border-ink-200 px-4 py-3 text-sm font-semibold text-ink-950">Products</div>
          <div className="divide-y divide-ink-200">
            {(order.items ?? []).map((item) => (
              <div className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[1fr_90px_130px_130px]" key={item.id}>
                <span className="font-semibold text-ink-950">{item.productNameSnapshot}</span>
                <span className="text-ink-600">{item.quantity}</span>
                <span className="text-ink-600">{formatMoney(item.unitPrice)} so'm</span>
                <span className="font-semibold text-ink-950">{formatMoney(item.lineTotal)} so'm</span>
              </div>
            ))}
          </div>
        </section>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Subtotal" value={`${formatMoney(order.subtotal)} so'm`} />
          <Info label="Discount" value={`${formatMoney(order.discount)} so'm`} />
          <Info label="Total" value={`${formatMoney(order.total)} so'm`} />
          <Info label="Paid" value={`${formatMoney(order.paidAmount)} so'm`} />
          <Info label="Remaining" value={`${formatMoney(order.remainingAmount)} so'm`} />
          <Info label="Created by" value={order.createdBy.fullName} />
          <Info label="CreatedAt" value={formatDateTime(order.createdAt)} />
          <Info label="UpdatedAt" value={formatDateTime(order.updatedAt)} />
        </dl>
        {order.note ? <p className="mt-4 rounded-md border border-ink-200 bg-[#f8faf7] p-3 text-sm text-ink-700">{order.note}</p> : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {canChangeStatus ? order.allowedTransitions.filter((item) => item !== 'CANCELLED').map((next) => (
            <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800" key={next} onClick={() => onStatus(order, next)} type="button">
              {statusActionLabels[next]}
            </button>
          )) : null}
          {canCancel && order.allowedTransitions.includes('CANCELLED') ? (
            <button className="h-10 rounded-md border border-petal-200 px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50" onClick={() => onCancel(order)} type="button">Bekor qilish</button>
          ) : null}
        </div>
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

function StatusBadge({ status }: { status: OrderStatus }) {
  const tone = status === 'CANCELLED' ? 'bg-petal-50 text-petal-700' : status === 'COMPLETED' ? 'bg-brand-50 text-brand-800' : status === 'READY' ? 'bg-sun-50 text-sun-700' : 'bg-ink-100 text-ink-700';
  return <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tone}`}>{status}</span>;
}

function TimelineStep({ label, active, done }: { label: string; active: boolean; done: boolean }) {
  return (
    <div className={`rounded-md border px-3 py-2 text-center text-xs font-semibold ${active ? 'border-brand-700 bg-brand-50 text-brand-800' : done ? 'border-ink-200 bg-[#dfe8df] text-ink-700' : 'border-ink-200 text-ink-400'}`}>
      {label}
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

function MoneyLine({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className={strong ? 'font-semibold text-ink-950' : 'text-ink-700'}>{formatMoney(String(value))} so'm</span>
    </div>
  );
}

function OrdersSkeleton() {
  return <div className="h-80 animate-pulse rounded-md border border-ink-200 bg-[#dfe8df]" />;
}

function OrdersError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-5 text-sm text-petal-700">
      <p className="font-semibold">Buyurtmalarni yuklab bo'lmadi.</p>
      <button className="mt-3 rounded-md bg-petal-600 px-4 py-2 text-sm font-semibold text-white" onClick={onRetry} type="button">Qayta urinish</button>
    </section>
  );
}

function OrdersEmpty({ isFiltered, canCreate, onCreate }: { isFiltered: boolean; canCreate: boolean; onCreate: () => void }) {
  return (
    <section className="rounded-md border border-dashed border-ink-200 bg-[#dfe8df] p-8 text-center">
      <ClipboardList aria-hidden="true" className="mx-auto text-ink-500" size={26} />
      <h2 className="mt-3 text-lg font-semibold text-ink-950">{isFiltered ? "Qidiruv bo'yicha buyurtma topilmadi." : 'Hozircha buyurtmalar mavjud emas.'}</h2>
      <p className="mt-1 text-sm text-ink-500">{isFiltered ? "Filterlarni o'zgartirib qayta urinib ko'ring." : 'Birinchi buyurtmangizni yarating.'}</p>
      {canCreate && !isFiltered ? <button className="mt-5 rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800" onClick={onCreate} type="button">Yangi buyurtma</button> : null}
    </section>
  );
}

function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2">
      <button className="h-9 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 disabled:opacity-50" disabled={page <= 1} onClick={() => onPage(page - 1)} type="button">Oldingi</button>
      <span className="text-sm text-ink-600">{page} / {totalPages}</span>
      <button className="h-9 rounded-md border border-ink-200 px-3 text-sm font-semibold text-ink-700 disabled:opacity-50" disabled={page >= totalPages} onClick={() => onPage(page + 1)} type="button">Keyingi</button>
    </div>
  );
}

function defaultOrderForm(): OrderFormValues {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  return {
    ...emptyForm,
    scheduledDate: date.toISOString().slice(0, 10),
    scheduledTime: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
  };
}

function validateOrder(values: OrderFormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.scheduledDate) errors.scheduledDate = 'Sana tanlang.';
  if (!values.scheduledTime) errors.scheduledTime = 'Vaqt tanlang.';
  if (values.scheduledDate && values.scheduledTime && new Date(`${values.scheduledDate}T${values.scheduledTime}`) <= new Date()) errors.scheduledDate = "Muddat o'tgan vaqt bo'lmasin.";
  if (values.fulfillmentType === 'DELIVERY' && !values.deliveryAddress.trim()) errors.deliveryAddress = 'Yetkazish manzilini kiriting.';
  if (values.items.length === 0 || values.items.some((item) => !item.productId || Number(normalizeMoney(item.quantity)) <= 0 || !normalizeMoney(item.unitPrice))) errors.items = "Mahsulot, miqdor va narxlarni to'g'ri kiriting.";
  const preview = calculatePreview(values);
  if (preview.discount > preview.subtotal) errors.discount = 'Chegirma subtotaldan katta bolmasin.';
  if (preview.paid > preview.total) errors.paidAmount = "Oldindan to'lov totaldan katta bolmasin.";
  return errors;
}

function calculatePreview(values: OrderFormValues) {
  const subtotal = values.items.reduce((sum, item) => sum + Number(normalizeMoney(item.quantity) || 0) * Number(normalizeMoney(item.unitPrice) || 0), 0);
  const discount = Number(normalizeMoney(values.discount) || 0);
  const total = Math.max(0, subtotal - discount);
  const paid = Number(normalizeMoney(values.paidAmount) || 0);
  return { subtotal, discount, total, paid, remaining: Math.max(0, total - paid) };
}

function extractFieldErrors(error: unknown): FieldErrors {
  const details = (error as { details?: { errors?: Record<string, string> } }).details;
  return details?.errors ?? {};
}

async function invalidateOrders(queryClient: ReturnType<typeof useQueryClient>) {
  await queryClient.invalidateQueries({ queryKey: ['orders'] });
  await queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
}

function cleanOptional(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function normalizeMoney(value: string) {
  return value.replace(/\s/g, '').trim();
}

function formatMoneyInput(value: string) {
  const normalized = normalizeMoney(value).replace(/[^\d.]/g, '');
  const [whole, decimal] = normalized.split('.');
  const formatted = whole ? new Intl.NumberFormat('uz-UZ').format(Number(whole)) : '';
  return decimal === undefined ? formatted : `${formatted}.${decimal.slice(0, 2)}`;
}

function formatMoney(value: string) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return new Intl.NumberFormat('uz-UZ').format(numeric);
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' });
}
