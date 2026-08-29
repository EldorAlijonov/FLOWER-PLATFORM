import type {
  CreateOrderInput,
  Debt,
  DebtStatus,
  Employee,
  EmployeeStatus,
  Expense,
  ExpenseCategory,
  InventoryItem,
  InventoryMovementType,
  Payment,
  PaymentMethod,
  Product,
  ReportSummary,
  Sale,
  ShopNotification,
  ShopNotificationEvent,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Eye,
  Flower2,
  Gift,
  PackagePlus,
  Plus,
  ReceiptText,
  RefreshCcw,
  Search,
  ShoppingCart,
  UserPlus,
  WalletCards,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CrmConfirmModal } from '../../components/app/CrmConfirmModal';
import { useToast } from '../../components/notifications/ToastProvider';
import { apiClient } from '../../lib/api-client';
import { useCurrentShop } from '../../lib/current-shop';

const paymentMethods: PaymentMethod[] = ['CASH', 'CARD', 'TRANSFER', 'ONLINE', 'OTHER'];
const debtStatuses: DebtStatus[] = ['OPEN', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'];
const expenseCategories: ExpenseCategory[] = [
  'FLOWER_PURCHASE',
  'PACKAGING',
  'DELIVERY',
  'SALARY',
  'RENT',
  'UTILITY',
  'MARKETING',
  'OTHER',
];
const movementTypes: InventoryMovementType[] = [
  'PURCHASE',
  'SALE',
  'RETURN',
  'ADJUSTMENT',
  'WASTE',
  'RESERVATION',
  'RESERVATION_RELEASE',
];
const notificationEvents: ShopNotificationEvent[] = [
  'NEW_ORDER',
  'ORDER_DUE',
  'ORDER_READY',
  'LOW_STOCK',
  'DEBT_DUE',
  'PAYMENT_RECEIVED',
  'SECURITY',
  'SYSTEM',
];

const saleCatalogs = [
  {
    key: 'flowers',
    title: 'Gullar va buketlar',
    description: 'Gullar, tayyor buketlar, buyurtma asosida guldasta va dekorativ kompozitsiyalar.',
    icon: Flower2,
    buttonLabel: 'Yangi gul buyurtmasi',
  },
  {
    key: 'gifts',
    title: "Sovg'alar va aksessuarlar",
    description: "Turli xil sovg'alar, qadoqlash, otkritka va sovg'a uchun kerak bo'ladigan buyumlar.",
    icon: Gift,
    buttonLabel: "Sovg'a/tovar sotish",
  },
] as const;

type SaleCatalogKey = (typeof saleCatalogs)[number]['key'];
type SaleFormMode = 'paid' | 'debt';

export function SalesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const [page, setPage] = useState(1);
  const q = useDebouncedFilter('');
  const [modal, setModal] = useState<SaleCatalogKey | null>(null);
  const canCreate = permissions.includes('sales.create');
  const query = { page, limit: 20, q: q.debounced || undefined };
  const salesQuery = useQuery({ queryKey: ['sales', query], queryFn: () => apiClient.sales.list(query) });
  const sales = salesQuery.data?.items ?? [];

  return (
    <PageShell
      eyebrow="CRM sales"
      title="Savdo"
    >
      {canCreate ? (
        <section className="grid gap-3 md:grid-cols-2">
          {saleCatalogs.map((catalog) => {
            const Icon = catalog.icon;

            return (
              <article className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm" key={catalog.key}>
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-800">
                    <Icon aria-hidden="true" size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-ink-950">{catalog.title}</h2>
                    <p className="mt-1 text-sm leading-6 text-ink-600">{catalog.description}</p>
                  </div>
                </div>
                <button
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 sm:w-auto"
                  onClick={() => setModal(catalog.key)}
                  type="button"
                >
                  <ShoppingCart aria-hidden="true" size={18} />
                  {catalog.buttonLabel}
                </button>
              </article>
            );
          })}
        </section>
      ) : null}
      <Filters>
        <SearchInput onChange={q.setValue} value={q.value} />
      </Filters>
      <DataState
        empty="Hozircha savdolar yo'q."
        error={salesQuery.isError}
        loading={salesQuery.isLoading}
        onRetry={() => salesQuery.refetch()}
        total={sales.length}
      />
      {sales.length ? (
        <ResponsiveTable
          columns={['Sana', 'Mijoz', 'Total', "To'langan", 'Qarz', 'Usul']}
          rows={sales.map((sale) => ({
            key: sale.id,
            cells: [
              formatDateTime(sale.createdAt),
              sale.customer?.name ?? 'Walk-in',
              money(sale.total),
              money(sale.paidAmount),
              money(sale.debtAmount),
              sale.paymentMethod,
            ],
            mobileTitle: sale.customer?.name ?? 'Walk-in',
            mobileMeta: `${money(sale.total)} · ${formatDateTime(sale.createdAt)}`,
          }))}
        />
      ) : null}
      <Pagination page={salesQuery.data?.pagination.page ?? page} totalPages={salesQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      {modal ? (
        modal === 'gifts' ? (
          <GiftSaleModal
            onClose={() => setModal(null)}
            onSaved={async () => {
              setModal(null);
              await invalidateOps(queryClient);
              toast.success({ title: 'Sovg‘a/tovar savdosi saqlandi.' });
            }}
          />
        ) : (
          <FlowerOrderModal
            onClose={() => setModal(null)}
            onSaved={async () => {
              setModal(null);
              await invalidateOps(queryClient);
              toast.success({ title: 'Gul buyurtmasi saqlandi.' });
            }}
          />
        )
      ) : null}
    </PageShell>
  );
}

export function PaymentsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [modal, setModal] = useState(false);
  const canCreate = permissions.includes('payments.create');
  const query = { page, limit: 20, method: method as PaymentMethod | undefined, from: dateStart(from), to: dateEnd(to) };
  const paymentsQuery = useQuery({ queryKey: ['payments', query], queryFn: () => apiClient.payments.list(query) });
  const payments = paymentsQuery.data?.items ?? [];

  return (
    <PageShell
      action={canCreate ? { label: "To'lov qo'shish", icon: Plus, onClick: () => setModal(true) } : undefined}
      eyebrow="CRM payments"
      title="To'lovlar"
    >
      <Filters>
        <SelectFilter label="Barcha usullar" onChange={setMethod} options={paymentMethods} value={method} />
        <DateInput onChange={setFrom} value={from} />
        <DateInput onChange={setTo} value={to} />
      </Filters>
      <DataState empty="To'lovlar topilmadi." error={paymentsQuery.isError} loading={paymentsQuery.isLoading} onRetry={() => paymentsQuery.refetch()} total={payments.length} />
      {payments.length ? <PaymentsList payments={payments} /> : null}
      <Pagination page={paymentsQuery.data?.pagination.page ?? page} totalPages={paymentsQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      {modal ? (
        <PaymentModal
          onClose={() => setModal(false)}
          onSaved={async () => {
            setModal(false);
            await invalidateOps(queryClient);
            toast.success({ title: "To'lov saqlandi." });
          }}
        />
      ) : null}
    </PageShell>
  );
}

export function DebtsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const q = useDebouncedFilter('');
  const [detail, setDetail] = useState<Debt | null>(null);
  const query = { page, limit: 20, q: q.debounced || undefined, status: status as DebtStatus | undefined };
  const debtsQuery = useQuery({ queryKey: ['debts', query], queryFn: () => apiClient.debts.list(query) });
  const detailQuery = useQuery({
    queryKey: ['debts', detail?.id],
    queryFn: () => apiClient.debts.get(detail?.id ?? ''),
    enabled: Boolean(detail),
  });
  const debts = debtsQuery.data?.items ?? [];

  return (
    <PageShell eyebrow="CRM debts" title="Qarzdorlik">
      <Filters>
        <SearchInput onChange={q.setValue} value={q.value} />
        <SelectFilter label="Barcha statuslar" onChange={setStatus} options={debtStatuses} value={status} />
      </Filters>
      <DataState empty="Qarzdorlik topilmadi." error={debtsQuery.isError} loading={debtsQuery.isLoading} onRetry={() => debtsQuery.refetch()} total={debts.length} />
      {debts.length ? (
        <ResponsiveTable
          columns={['Mijoz', 'Asl summa', 'Qoldiq', 'Status', 'Muddat', 'Amal']}
          rows={debts.map((debt) => ({
            key: debt.id,
            cells: [
              debt.customer.name,
              money(debt.originalAmount),
              money(debt.remainingAmount),
              debt.status,
              debt.dueDate ? formatDate(debt.dueDate) : '-',
              <button className="icon-button" onClick={() => setDetail(debt)} title="Tarix" type="button"><Eye size={16} /></button>,
            ],
            mobileTitle: debt.customer.name,
            mobileMeta: `${money(debt.remainingAmount)} · ${debt.status}`,
          }))}
        />
      ) : null}
      <Pagination page={debtsQuery.data?.pagination.page ?? page} totalPages={debtsQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      {detail && detailQuery.data ? <DebtDetailModal debt={detailQuery.data} onClose={() => setDetail(null)} /> : null}
    </PageShell>
  );
}

export function InventoryPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const [page, setPage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const q = useDebouncedFilter('');
  const [lowStock, setLowStock] = useState(false);
  const [type, setType] = useState('');
  const [modal, setModal] = useState<InventoryItem | null>(null);
  const canAdjust = permissions.includes('inventory.adjust');
  const inventoryQuery = useQuery({
    queryKey: ['inventory', page, q.debounced, lowStock],
    queryFn: () => apiClient.inventory.list({ page, limit: 20, q: q.debounced || undefined, lowStock: lowStock || undefined }),
  });
  const movementsQuery = useQuery({
    queryKey: ['inventory-movements', movementPage, type],
    queryFn: () => apiClient.inventory.movements({ page: movementPage, limit: 20, type: type as InventoryMovementType | undefined }),
  });
  const items = inventoryQuery.data?.items ?? [];
  const movements = movementsQuery.data?.items ?? [];

  return (
    <PageShell eyebrow="CRM inventory" title="Ombor">
      <Filters>
        <SearchInput onChange={q.setValue} value={q.value} />
        <label className="flex h-10 items-center gap-2 rounded-md border border-ink-200 bg-[#f8faf7] px-3 text-sm font-semibold text-ink-700">
          <input checked={lowStock} onChange={(event) => setLowStock(event.target.checked)} type="checkbox" />
          Low stock
        </label>
      </Filters>
      <DataState empty="Omborda kuzatiladigan mahsulot yo'q." error={inventoryQuery.isError} loading={inventoryQuery.isLoading} onRetry={() => inventoryQuery.refetch()} total={items.length} />
      {items.length ? (
        <ResponsiveTable
          columns={['Mahsulot', 'SKU', 'Qoldiq', 'Reserved', 'Available', 'Status', 'Amal']}
          rows={items.map((item) => ({
            key: item.id,
            cells: [
              item.name,
              item.sku ?? '-',
              item.quantityOnHand,
              item.quantityReserved,
              item.availableQuantity,
              item.lowStock ? 'LOW' : 'OK',
              canAdjust ? <button className="icon-button" onClick={() => setModal(item)} title="Adjustment" type="button"><PackagePlus size={16} /></button> : '-',
            ],
            mobileTitle: item.name,
            mobileMeta: `Available: ${item.availableQuantity}`,
          }))}
        />
      ) : null}
      <Pagination page={inventoryQuery.data?.pagination.page ?? page} totalPages={inventoryQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      <SectionTitle title="Movement history" />
      <Filters>
        <SelectFilter label="Barcha movementlar" onChange={setType} options={movementTypes} value={type} />
      </Filters>
      {movements.length ? (
        <ResponsiveTable
          columns={['Sana', 'Mahsulot', 'Type', 'Miqdor', 'Sabab']}
          rows={movements.map((movement) => ({
            key: movement.id,
            cells: [formatDateTime(movement.createdAt), movement.product.name, movement.type, movement.quantity, movement.reason ?? '-'],
            mobileTitle: movement.product.name,
            mobileMeta: `${movement.type} · ${movement.quantity}`,
          }))}
        />
      ) : null}
      <Pagination page={movementsQuery.data?.pagination.page ?? movementPage} totalPages={movementsQuery.data?.pagination.totalPages ?? 1} onPage={setMovementPage} />
      {modal ? (
        <InventoryAdjustModal
          item={modal}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            await queryClient.invalidateQueries({ queryKey: ['inventory'] });
            await queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
            toast.success({ title: 'Ombor yangilandi.' });
          }}
        />
      ) : null}
    </PageShell>
  );
}

export function ExpensesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [modal, setModal] = useState<Expense | 'create' | null>(null);
  const [cancel, setCancel] = useState<Expense | null>(null);
  const canCreate = permissions.includes('expenses.create');
  const query = { page, limit: 20, category: category || undefined, from: dateStart(from), to: dateEnd(to) };
  const expensesQuery = useQuery({ queryKey: ['expenses', query], queryFn: () => apiClient.expenses.list(query) });
  const expenses = expensesQuery.data?.items ?? [];
  const cancelMutation = useMutation({
    mutationFn: (expense: Expense) => apiClient.expenses.cancel(expense.id),
    onSuccess: async () => {
      setCancel(null);
      await invalidateOps(queryClient);
      toast.success({ title: 'Xarajat bekor qilindi.' });
    },
    onError: () => toast.error({ title: 'Xarajatni bekor qilib bo‘lmadi.' }),
  });

  return (
    <PageShell
      action={canCreate ? { label: 'Xarajat yozish', icon: Plus, onClick: () => setModal('create') } : undefined}
      eyebrow="CRM expenses"
      title="Xarajatlar"
    >
      <SummaryStrip items={[{ label: 'Umumiy summa', value: money(expensesQuery.data?.summary.totalAmount ?? '0') }]} />
      <Filters>
        <SelectFilter label="Barcha kategoriyalar" onChange={setCategory} options={expenseCategories} value={category} />
        <DateInput onChange={setFrom} value={from} />
        <DateInput onChange={setTo} value={to} />
      </Filters>
      <DataState empty="Xarajatlar topilmadi." error={expensesQuery.isError} loading={expensesQuery.isLoading} onRetry={() => expensesQuery.refetch()} total={expenses.length} />
      {expenses.length ? (
        <ResponsiveTable
          columns={['Sana', 'Kategoriya', 'Summa', 'Usul', 'Status', 'Amal']}
          rows={expenses.map((expense) => ({
            key: expense.id,
            cells: [
              formatDate(expense.expenseDate),
              expense.category,
              money(expense.amount),
              expense.paymentMethod,
              expense.status,
              canCreate && expense.status === 'ACTIVE' ? (
                <button className="icon-button" onClick={() => setCancel(expense)} title="Bekor qilish" type="button"><X size={16} /></button>
              ) : '-',
            ],
            mobileTitle: String(expense.category),
            mobileMeta: `${money(expense.amount)} · ${formatDate(expense.expenseDate)}`,
          }))}
        />
      ) : null}
      <Pagination page={expensesQuery.data?.pagination.page ?? page} totalPages={expensesQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      {modal ? (
        <ExpenseModal
          expense={modal === 'create' ? undefined : modal}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            await invalidateOps(queryClient);
            toast.success({ title: 'Xarajat saqlandi.' });
          }}
        />
      ) : null}
      <CrmConfirmModal
        confirmLabel="Bekor qilish"
        message={cancel ? `${cancel.category} xarajatini bekor qilasiz. Tarix o'chmaydi.` : ''}
        onCancel={() => setCancel(null)}
        onConfirm={() => cancel && cancelMutation.mutate(cancel)}
        open={Boolean(cancel)}
        pending={cancelMutation.isPending}
        title="Xarajatni bekor qilish"
      />
    </PageShell>
  );
}

export function ReportsPage() {
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const reportRange = useMemo(() => resolveRange(range, customFrom, customTo), [range, customFrom, customTo]);
  const reportsQuery = useQuery({ queryKey: ['reports', reportRange], queryFn: () => apiClient.reports.summary(reportRange) });
  const data = reportsQuery.data;

  return (
    <PageShell eyebrow="CRM reports" title="Hisobotlar">
      <Filters>
        <select className="field-input" onChange={(event) => setRange(event.target.value)} value={range}>
          <option value="today">Bugun</option>
          <option value="yesterday">Kecha</option>
          <option value="7">7 kun</option>
          <option value="30">30 kun</option>
          <option value="month">Joriy oy</option>
          <option value="custom">Custom</option>
        </select>
        {range === 'custom' ? <DateInput onChange={setCustomFrom} value={customFrom} /> : null}
        {range === 'custom' ? <DateInput onChange={setCustomTo} value={customTo} /> : null}
      </Filters>
      <DataState empty="Hisobot uchun ma'lumot yo'q." error={reportsQuery.isError} loading={reportsQuery.isLoading} onRetry={() => reportsQuery.refetch()} total={data ? 1 : 0} />
      {data ? <ReportBody data={data} /> : null}
    </PageShell>
  );
}

export function NotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [event, setEvent] = useState('');
  const query = { page, limit: 20, status: status as 'all', event: event as ShopNotificationEvent | undefined };
  const notificationsQuery = useQuery({ queryKey: ['shop-notifications', query], queryFn: () => apiClient.shopNotifications.list(query) });
  const notifications = notificationsQuery.data?.items ?? [];
  const markAllMutation = useMutation({
    mutationFn: () => apiClient.shopNotifications.markAllRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['shop-notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['crm-notification-count'] });
      toast.success({ title: "Hammasi o'qildi." });
    },
  });

  return (
    <PageShell action={{ label: "Hammasini o'qildi", icon: CheckCircle2, onClick: () => markAllMutation.mutate() }} eyebrow="CRM notifications" title="Bildirishnomalar">
      <Filters>
        <select className="field-input" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="all">Barchasi</option>
          <option value="unread">O'qilmagan</option>
          <option value="read">O'qilgan</option>
          <option value="archived">Arxiv</option>
        </select>
        <SelectFilter label="Barcha turlar" onChange={setEvent} options={notificationEvents} value={event} />
      </Filters>
      <DataState empty="Bildirishnoma topilmadi." error={notificationsQuery.isError} loading={notificationsQuery.isLoading} onRetry={() => notificationsQuery.refetch()} total={notifications.length} />
      {notifications.length ? <NotificationsList notifications={notifications} /> : null}
      <Pagination page={notificationsQuery.data?.pagination.page ?? page} totalPages={notificationsQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
    </PageShell>
  );
}

export function EmployeesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const q = useDebouncedFilter('');
  const [modal, setModal] = useState<Employee | 'create' | null>(null);
  const canManage = permissions.includes('employees.manage');
  const query = { page, limit: 20, q: q.debounced || undefined, status: status as EmployeeStatus | undefined };
  const employeesQuery = useQuery({ queryKey: ['employees', query], queryFn: () => apiClient.employees.list(query) });
  const employees = employeesQuery.data?.items ?? [];

  return (
    <PageShell action={canManage ? { label: "Xodim qo'shish", icon: UserPlus, onClick: () => setModal('create') } : undefined} eyebrow="CRM employees" title="Xodimlar">
      <Filters>
        <SearchInput onChange={q.setValue} value={q.value} />
        <SelectFilter label="Barcha statuslar" onChange={setStatus} options={['ACTIVE', 'DISABLED']} value={status} />
      </Filters>
      <DataState empty="Xodim topilmadi." error={employeesQuery.isError} loading={employeesQuery.isLoading} onRetry={() => employeesQuery.refetch()} total={employees.length} />
      {employees.length ? (
        <ResponsiveTable
          columns={['Ism', 'Login', 'Role', 'Status', 'Last login', 'Amal']}
          rows={employees.map((employee) => ({
            key: employee.id,
            cells: [
              employee.fullName,
              employee.login,
              employee.role,
              employee.status,
              employee.lastLoginAt ? formatDateTime(employee.lastLoginAt) : '-',
              canManage ? <button className="icon-button" onClick={() => setModal(employee)} title="Edit" type="button"><Eye size={16} /></button> : '-',
            ],
            mobileTitle: employee.fullName,
            mobileMeta: `${employee.role} · ${employee.status}`,
          }))}
        />
      ) : null}
      <Pagination page={employeesQuery.data?.pagination.page ?? page} totalPages={employeesQuery.data?.pagination.totalPages ?? 1} onPage={setPage} />
      {modal ? (
        <EmployeeModal
          employee={modal === 'create' ? undefined : modal}
          onClose={() => setModal(null)}
          onSaved={async (temporaryPassword) => {
            setModal(null);
            await queryClient.invalidateQueries({ queryKey: ['employees'] });
            toast.success({ title: 'Xodim saqlandi.', message: temporaryPassword ? `Temporary password: ${temporaryPassword}` : undefined, durationMs: 12000 });
          }}
        />
      ) : null}
    </PageShell>
  );
}

export function SettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({ queryKey: ['shop-settings'], queryFn: () => apiClient.shopSettings.get() });
  const settings = settingsQuery.data;
  const updateMutation = useMutation({
    mutationFn: (body: { name: string; phone: string; address: string; logoUrl: string }) =>
      apiClient.shopSettings.update({
        name: body.name,
        phone: body.phone,
        address: body.address || null,
        logoUrl: body.logoUrl || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['shop-settings'] });
      await queryClient.invalidateQueries({ queryKey: ['crm-context'] });
      toast.success({ title: 'Sozlamalar saqlandi.' });
    },
    onError: () => toast.error({ title: 'Sozlamalarni saqlab bo‘lmadi.' }),
  });

  return (
    <PageShell eyebrow="CRM settings" title="Sozlamalar">
      <DataState empty="Sozlamalar topilmadi." error={settingsQuery.isError} loading={settingsQuery.isLoading} onRetry={() => settingsQuery.refetch()} total={settings ? 1 : 0} />
      {settings ? (
        <SettingsForm
          pending={updateMutation.isPending}
          settings={settings}
          onSubmit={(values) => updateMutation.mutate(values)}
        />
      ) : null}
    </PageShell>
  );
}

function SaleModal({ catalogKey, onClose, onSaved }: { catalogKey: SaleCatalogKey; onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [customerId, setCustomerId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const catalog = saleCatalogs.find((item) => item.key === catalogKey) ?? saleCatalogs[0];
  const customersQuery = useQuery({ queryKey: ['customers', 'sale-select'], queryFn: () => apiClient.customers.list({ limit: 100, status: 'ACTIVE' }) });
  const productsQuery = useQuery({ queryKey: ['products', 'sale-select'], queryFn: () => apiClient.products.list({ limit: 100, status: 'ACTIVE', sortBy: 'name', sortOrder: 'asc' }) });
  const product = productsQuery.data?.items.find((item) => item.id === productId);
  const total = Number(product?.salePrice ?? 0) * Number(quantity || 0);
  const mutation = useMutation({
    mutationFn: () => apiClient.sales.create({
      customerId: customerId || null,
      paidAmount: normalizeMoney(paidAmount) || '0',
      paymentMethod,
      items: [{ productId, quantity: normalizeMoney(quantity), unitPrice: product?.salePrice }],
    }),
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: 'Savdoni yaratib bo‘lmadi.', message: firstError(error) }),
  });

  return (
    <Modal onClose={onClose} title={catalog.title}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <div className="rounded-md border border-brand-100 bg-brand-50 p-3 text-sm leading-6 text-brand-900">
          {catalog.description}
        </div>
        <Field label="Mijoz">
          <select className="field-input" onChange={(event) => setCustomerId(event.target.value)} value={customerId}>
            <option value="">Walk-in</option>
            {customersQuery.data?.items.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}
          </select>
        </Field>
        <Field label="Mahsulot" required>
          <select className="field-input" onChange={(event) => setProductId(event.target.value)} value={productId}>
            <option value="">Tanlang</option>
            {productsQuery.data?.items.map((item: Product) => <option key={item.id} value={item.id}>{item.name} · {money(item.salePrice)}</option>)}
          </select>
        </Field>
        <Field label="Miqdor" required><input className="field-input" inputMode="decimal" onChange={(event) => setQuantity(formatNumberInput(event.target.value))} value={quantity} /></Field>
        <Field label="To'langan"><input className="field-input" inputMode="decimal" onChange={(event) => setPaidAmount(formatMoneyInput(event.target.value))} value={paidAmount} /></Field>
        <Field label="To'lov usuli"><SelectFilter label="" onChange={(value) => setPaymentMethod(value as PaymentMethod)} options={paymentMethods} value={paymentMethod} /></Field>
        <SummaryStrip items={[{ label: 'Total', value: money(String(total)) }, { label: 'Qarz', value: money(String(Math.max(0, total - Number(normalizeMoney(paidAmount) || 0)))) }]} />
        <ModalActions onClose={onClose} pending={mutation.isPending} submitLabel="Savdo qilish" />
      </form>
    </Modal>
  );
}

function GiftSaleModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [productName, setProductName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [saleMode, setSaleMode] = useState<SaleFormMode>('paid');
  const [note, setNote] = useState('');
  const productsQuery = useQuery({ queryKey: ['products', 'sale-select'], queryFn: () => apiClient.products.list({ limit: 100, status: 'ACTIVE', sortBy: 'name', sortOrder: 'asc' }) });
  const products = productsQuery.data?.items ?? [];
  const product = products.find((item) => item.name.toLowerCase() === productName.trim().toLowerCase());
  const total = Number(normalizeMoney(totalAmount) || product?.salePrice || 0);
  const paid = saleMode === 'paid' ? total : Number(normalizeMoney(paidAmount) || 0);
  const debt = Math.max(0, total - paid);
  const mutation = useMutation({
    mutationFn: () => {
      if (!product) throw new Error("Mahsulotlar ro'yxatidan mavjud tovarni tanlang.");
      return apiClient.sales.create({
        customerId: null,
        paidAmount: String(paid),
        paymentMethod,
        note: joinNote([customerName ? `Mijoz: ${customerName}` : '', phone ? `Telefon: +998 ${phone}` : '', note]),
        items: [{ productId: product.id, quantity: '1', unitPrice: String(total) }],
      });
    },
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: "Sovg'a/tovar savdosini saqlab bo'lmadi.", message: firstError(error) ?? (error as Error).message }),
  });

  return (
    <DarkSalesModal maxWidth="max-w-2xl" onClose={onClose} title="Sovg'a/tovar sotish">
      <form className="grid gap-4 p-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <DarkField label="Tovar nomi">
          <input className={darkInputClass} list="gift-products" onChange={(event) => setProductName(event.target.value)} value={productName} />
          <datalist id="gift-products">
            {products.map((item: Product) => <option key={item.id} value={item.name} />)}
          </datalist>
        </DarkField>
        <DarkField label="To'lov turi">
          <select className={darkInputClass} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} value={paymentMethod}>
            <option value="CASH">Naqd</option>
            <option value="CARD">Karta</option>
            <option value="TRANSFER">Pul o'tkazma</option>
            <option value="ONLINE">Online</option>
            <option value="OTHER">Boshqa</option>
          </select>
        </DarkField>
        <DarkField label="Mijoz ismi"><input className={darkInputClass} onChange={(event) => setCustomerName(event.target.value)} value={customerName} /></DarkField>
        <DarkField label="Telefon"><PhoneInput onChange={setPhone} value={phone} /></DarkField>
        <DarkField label="Jami summa"><input className={darkInputClass} inputMode="decimal" onChange={(event) => setTotalAmount(formatMoneyInput(event.target.value))} value={totalAmount} /></DarkField>
        <DarkField label="Qilingan to'lov"><input className={darkInputClass} disabled={saleMode === 'paid'} inputMode="decimal" onChange={(event) => setPaidAmount(formatMoneyInput(event.target.value))} value={saleMode === 'paid' ? formatMoneyInput(String(total)) : paidAmount} /></DarkField>
        <DebtPreview amount={debt} />
        <button className={`min-h-16 rounded-md border px-3 text-sm font-semibold ${saleMode === 'paid' ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-ink-200 bg-[#f8faf7] text-ink-700 hover:bg-brand-50'}`} onClick={() => setSaleMode((current) => current === 'paid' ? 'debt' : 'paid')} type="button">
          To'liq to'landi
        </button>
        <div>
          <DarkField label="Izoh"><textarea className={`${darkInputClass} min-h-20 py-2`} onChange={(event) => setNote(event.target.value)} value={note} /></DarkField>
        </div>
        <div className="md:col-span-2">
          <button className="h-10 w-full rounded-md bg-brand-700 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 disabled:opacity-70" disabled={mutation.isPending} type="submit">
            {mutation.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </form>
    </DarkSalesModal>
  );
}

function FlowerOrderModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState('NEW');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [details, setDetails] = useState('');
  const [note, setNote] = useState('');
  const total = Number(normalizeMoney(totalAmount) || 0);
  const paid = Number(normalizeMoney(paidAmount) || 0);
  const debt = Math.max(0, total - paid);
  const mutation = useMutation({
    mutationFn: () => {
      if (!scheduledAt) throw new Error('Olib ketish sanasini kiriting.');
      const body: CreateOrderInput = {
        customerId: null,
        fulfillmentType: 'PICKUP',
        scheduledAt: new Date(scheduledAt).toISOString(),
        paidAmount: normalizeMoney(paidAmount) || '0',
        note: joinNote([customerName ? `Mijoz: ${customerName}` : '', phone ? `Telefon: +998 ${phone}` : '', status ? `Status: ${status}` : '', details ? `Tafsilot: ${details}` : '', note]),
        items: [{ productNameSnapshot: 'Gul buyurtmasi', quantity: '1', unitPrice: normalizeMoney(totalAmount) || '0', note: details || undefined }],
      };
      return apiClient.orders.create(body);
    },
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: "Gul buyurtmasini saqlab bo'lmadi.", message: firstError(error) ?? (error as Error).message }),
  });

  return (
    <DarkSalesModal maxWidth="max-w-3xl" onClose={onClose} title="Yangi gul buyurtmasi">
      <form className="grid gap-4 p-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <DarkField label="Mijoz ismi"><input className={darkInputClass} onChange={(event) => setCustomerName(event.target.value)} value={customerName} /></DarkField>
        <DarkField label="Aloqa telefoni"><PhoneInput onChange={setPhone} value={phone} /></DarkField>
        <DarkField label="Status">
          <select className={darkInputClass} onChange={(event) => setStatus(event.target.value)} value={status}>
            <option value="NEW">Yangi</option>
            <option value="CONFIRMED">Tasdiqlangan</option>
            <option value="PREPARING">Tayyorlanmoqda</option>
          </select>
        </DarkField>
        <DarkField label="Gul buyurtma summasi"><input className={darkInputClass} inputMode="decimal" onChange={(event) => setTotalAmount(formatMoneyInput(event.target.value))} value={totalAmount} /></DarkField>
        <DarkField label="Oldindan to'lov"><input className={darkInputClass} inputMode="decimal" onChange={(event) => setPaidAmount(formatMoneyInput(event.target.value))} value={paidAmount} /></DarkField>
        <DebtPreview amount={debt} />
        <DarkField label="Olib ketish sanasi"><input className={darkInputClass} min={toDatetimeLocalValue(new Date())} onChange={(event) => setScheduledAt(event.target.value)} type="datetime-local" value={scheduledAt} /></DarkField>
        <DarkField label="Gul buyurtmasi tafsiloti"><textarea className={`${darkInputClass} min-h-20 py-2`} onChange={(event) => setDetails(event.target.value)} value={details} /></DarkField>
        <DarkField label="Izoh"><textarea className={`${darkInputClass} min-h-20 py-2`} onChange={(event) => setNote(event.target.value)} value={note} /></DarkField>
        <div className="md:col-span-2">
          <button className="h-10 w-full rounded-md bg-brand-700 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 disabled:opacity-70" disabled={mutation.isPending} type="submit">
            {mutation.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </form>
    </DarkSalesModal>
  );
}

function PaymentModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [debtId, setDebtId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const debtsQuery = useQuery({ queryKey: ['debts', 'payment-select'], queryFn: () => apiClient.debts.list({ limit: 100, status: 'OPEN' }) });
  const customersQuery = useQuery({ queryKey: ['customers', 'payment-select'], queryFn: () => apiClient.customers.list({ limit: 100, status: 'ACTIVE' }) });
  const selectedDebt = debtsQuery.data?.items.find((item) => item.id === debtId);
  const mutation = useMutation({
    mutationFn: () => apiClient.payments.create({ debtId: debtId || undefined, customerId: debtId ? undefined : customerId || undefined, amount: normalizeMoney(amount), method }),
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: "To'lovni saqlab bo‘lmadi.", message: firstError(error) }),
  });

  useEffect(() => {
    if (selectedDebt) setAmount(formatMoneyInput(selectedDebt.remainingAmount));
  }, [selectedDebt]);

  return (
    <Modal onClose={onClose} title="Yangi to'lov">
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <Field label="Qarzga bog'lash">
          <select className="field-input" onChange={(event) => setDebtId(event.target.value)} value={debtId}>
            <option value="">Oddiy to'lov</option>
            {debtsQuery.data?.items.map((debt) => <option key={debt.id} value={debt.id}>{debt.customer.name} · {money(debt.remainingAmount)}</option>)}
          </select>
        </Field>
        {!debtId ? (
          <Field label="Mijoz">
            <select className="field-input" onChange={(event) => setCustomerId(event.target.value)} value={customerId}>
              <option value="">Tanlanmagan</option>
              {customersQuery.data?.items.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}
            </select>
          </Field>
        ) : null}
        <Field label="Summa" required><input className="field-input" inputMode="decimal" onChange={(event) => setAmount(formatMoneyInput(event.target.value))} value={amount} /></Field>
        <Field label="Usul"><SelectFilter label="" onChange={(value) => setMethod(value as PaymentMethod)} options={paymentMethods} value={method} /></Field>
        <ModalActions onClose={onClose} pending={mutation.isPending} submitLabel="Saqlash" />
      </form>
    </Modal>
  );
}

function InventoryAdjustModal({ item, onClose, onSaved }: { item: InventoryItem; onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const mutation = useMutation({
    mutationFn: () => apiClient.inventory.adjust({ productId: item.id, quantity: normalizeMoney(quantity), reason }),
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: 'Omborni yangilab bo‘lmadi.', message: firstError(error) }),
  });

  return (
    <Modal onClose={onClose} title={`${item.name} adjustment`}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <SummaryStrip items={[{ label: 'Hozirgi qoldiq', value: item.quantityOnHand }, { label: 'Available', value: item.availableQuantity }]} />
        <Field label="Miqdor (+ kirim, - chiqim)" required><input className="field-input" onChange={(event) => setQuantity(formatSignedNumberInput(event.target.value))} value={quantity} /></Field>
        <Field label="Sabab" required><input className="field-input" onChange={(event) => setReason(event.target.value)} value={reason} /></Field>
        <ModalActions onClose={onClose} pending={mutation.isPending} submitLabel="Yangilash" />
      </form>
    </Modal>
  );
}

function ExpenseModal({ expense, onClose, onSaved }: { expense?: Expense; onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [category, setCategory] = useState(String(expense?.category ?? 'FLOWER_PURCHASE'));
  const [amount, setAmount] = useState(expense ? formatMoneyInput(expense.amount) : '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(expense?.paymentMethod ?? 'CASH');
  const [expenseDate, setExpenseDate] = useState(expense?.expenseDate.slice(0, 10) ?? new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState(expense?.description ?? '');
  const mutation = useMutation({
    mutationFn: () => {
      const body = { category, amount: normalizeMoney(amount), paymentMethod, expenseDate: new Date(`${expenseDate}T12:00:00`).toISOString(), description: description.trim() || undefined };
      return expense ? apiClient.expenses.update(expense.id, body) : apiClient.expenses.create(body);
    },
    onSuccess: onSaved,
    onError: (error) => toast.error({ title: 'Xarajatni saqlab bo‘lmadi.', message: firstError(error) }),
  });

  return (
    <Modal onClose={onClose} title={expense ? 'Xarajatni tahrirlash' : 'Yangi xarajat'}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <Field label="Kategoriya"><SelectFilter label="" onChange={setCategory} options={expenseCategories} value={category} /></Field>
        <Field label="Summa" required><input className="field-input" inputMode="decimal" onChange={(event) => setAmount(formatMoneyInput(event.target.value))} value={amount} /></Field>
        <Field label="Usul"><SelectFilter label="" onChange={(value) => setPaymentMethod(value as PaymentMethod)} options={paymentMethods} value={paymentMethod} /></Field>
        <Field label="Sana"><DateInput onChange={setExpenseDate} value={expenseDate} /></Field>
        <Field label="Izoh"><textarea className="field-input min-h-24 py-2" onChange={(event) => setDescription(event.target.value)} value={description} /></Field>
        <ModalActions onClose={onClose} pending={mutation.isPending} submitLabel="Saqlash" />
      </form>
    </Modal>
  );
}

function EmployeeModal({ employee, onClose, onSaved }: { employee?: Employee; onClose: () => void; onSaved: (temporaryPassword?: string) => Promise<void> }) {
  const toast = useToast();
  const [fullName, setFullName] = useState(employee?.fullName ?? '');
  const [login, setLogin] = useState(employee?.login ?? '');
  const [role, setRole] = useState<Employee['role']>(employee?.role ?? 'STAFF');
  const [status, setStatus] = useState<EmployeeStatus>(employee?.status ?? 'ACTIVE');
  const updateMutation = useMutation({
    mutationFn: async () => {
      if (employee) {
        await apiClient.employees.update(employee.id, { fullName, role, status });
        return { temporaryPassword: undefined };
      }
      const created = await apiClient.employees.create({ fullName, login, role });
      return { temporaryPassword: created.temporaryPassword };
    },
    onSuccess: (value) => onSaved(value.temporaryPassword),
    onError: (error) => toast.error({ title: 'Xodimni saqlab bo‘lmadi.', message: firstError(error) }),
  });
  const resetMutation = useMutation({
    mutationFn: () => apiClient.employees.resetPassword(employee?.id ?? ''),
    onSuccess: (value) => onSaved(value.temporaryPassword),
    onError: () => toast.error({ title: 'Parol reset qilib bo‘lmadi.' }),
  });

  return (
    <Modal onClose={onClose} title={employee ? 'Xodim' : "Yangi xodim"}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); updateMutation.mutate(); }}>
        <Field label="Ism" required><input className="field-input" onChange={(event) => setFullName(event.target.value)} value={fullName} /></Field>
        <Field label="Login" required><input className="field-input" disabled={Boolean(employee)} onChange={(event) => setLogin(event.target.value)} value={login} /></Field>
        <Field label="Role"><SelectFilter label="" onChange={(value) => setRole(value as Employee['role'])} options={['OWNER', 'MANAGER', 'STAFF']} value={role} /></Field>
        {employee ? <Field label="Status"><SelectFilter label="" onChange={(value) => setStatus(value as EmployeeStatus)} options={['ACTIVE', 'DISABLED']} value={status} /></Field> : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          {employee ? <button className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-brand-700" disabled={resetMutation.isPending} onClick={() => resetMutation.mutate()} type="button">Parol reset</button> : <span />}
          <ModalActions onClose={onClose} pending={updateMutation.isPending} submitLabel="Saqlash" />
        </div>
      </form>
    </Modal>
  );
}

function SettingsForm({ settings, pending, onSubmit }: { settings: { name: string; phone: string; address: string | null; logoUrl: string | null; plan: string; subscriptionStatus: string; status: string }; pending: boolean; onSubmit: (values: { name: string; phone: string; address: string; logoUrl: string }) => void }) {
  const [name, setName] = useState(settings.name);
  const [phone, setPhone] = useState(settings.phone);
  const [address, setAddress] = useState(settings.address ?? '');
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? '');

  return (
    <form className="max-w-3xl space-y-4 rounded-md border border-ink-200 bg-[#dfe8df] p-4" onSubmit={(event) => { event.preventDefault(); onSubmit({ name, phone, address, logoUrl }); }}>
      <SummaryStrip items={[{ label: 'Plan', value: settings.plan }, { label: 'Subscription', value: settings.subscriptionStatus }, { label: 'Platform status', value: settings.status }]} />
      <Field label="Do'kon nomi" required><input className="field-input" onChange={(event) => setName(event.target.value)} value={name} /></Field>
      <Field label="Telefon"><PhoneInput fullValue onChange={setPhone} value={phone} /></Field>
      <Field label="Manzil"><input className="field-input" onChange={(event) => setAddress(event.target.value)} value={address} /></Field>
      <Field label="Logo URL"><input className="field-input" onChange={(event) => setLogoUrl(event.target.value)} value={logoUrl} /></Field>
      <div className="rounded-md border border-sun-200 bg-sun-50 p-3 text-sm text-sun-800">Plan, subscription va platform status faqat Service Panel orqali o'zgaradi.</div>
      <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70" disabled={pending} type="submit">{pending ? 'Saqlanmoqda...' : 'Saqlash'}</button>
    </form>
  );
}

function PaymentsList({ payments }: { payments: Payment[] }) {
  return (
    <ResponsiveTable
      columns={['Sana', 'Mijoz', 'Summa', 'Usul', 'Bog‘lanish', 'Status']}
      rows={payments.map((payment) => ({
        key: payment.id,
        cells: [
          formatDateTime(payment.createdAt),
          payment.customer?.name ?? '-',
          money(payment.amount),
          payment.method,
          payment.debtId ? 'Debt' : payment.saleId ? 'Sale' : payment.orderId ? 'Order' : '-',
          payment.status,
        ],
        mobileTitle: payment.customer?.name ?? payment.method,
        mobileMeta: `${money(payment.amount)} · ${formatDateTime(payment.createdAt)}`,
      }))}
    />
  );
}

function DebtDetailModal({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  return (
    <Modal onClose={onClose} title={`${debt.customer.name} qarzi`}>
      <SummaryStrip items={[{ label: 'Asl summa', value: money(debt.originalAmount) }, { label: 'Qoldiq', value: money(debt.remainingAmount) }, { label: 'Status', value: debt.status }]} />
      <SectionTitle title="Payment history" />
      {debt.payments?.length ? (
        <div className="divide-y divide-ink-200 rounded-md border border-ink-200 bg-[#f8faf7]">
          {debt.payments.map((payment) => (
            <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm" key={payment.id}>
              <span>{formatDateTime(payment.createdAt)} · {payment.method}</span>
              <strong>{money(payment.amount)}</strong>
            </div>
          ))}
        </div>
      ) : <p className="text-sm text-ink-500">To'lov tarixi yo'q.</p>}
    </Modal>
  );
}

function ReportBody({ data }: { data: ReportSummary }) {
  return (
    <div className="space-y-5">
      <SummaryStrip
        items={[
          { label: 'Revenue', value: money(data.totals.revenue) },
          { label: 'Payments', value: money(data.totals.payments) },
          { label: 'Debt', value: money(data.totals.debt) },
          { label: 'Expenses', value: money(data.totals.expenses) },
          { label: 'Gross profit', value: money(data.totals.grossProfit) },
          { label: 'Net profit', value: money(data.totals.netProfit) },
        ]}
      />
      <section className="grid gap-4 lg:grid-cols-2">
        <ReportPanel title="Top mahsulotlar" items={data.topProducts.map((item) => `${item.name}: ${money(item.total)} (${item.quantity})`)} />
        <ReportPanel title="Payment methods" items={data.paymentMethods.map((item) => `${item.method}: ${money(item.amount)} (${item.count})`)} />
      </section>
    </div>
  );
}

function ReportPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4">
      <h2 className="text-sm font-semibold text-ink-950">{title}</h2>
      <div className="mt-3 space-y-2 text-sm text-ink-700">
        {items.length ? items.map((item) => <p key={item}>{item}</p>) : <p>Ma'lumot yo'q.</p>}
      </div>
    </section>
  );
}

function NotificationsList({ notifications }: { notifications: ShopNotification[] }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const markRead = useMutation({
    mutationFn: (id: string) => apiClient.shopNotifications.markRead(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['shop-notifications'] });
      await queryClient.invalidateQueries({ queryKey: ['crm-notification-count'] });
    },
    onError: () => toast.error({ title: "Bildirishnomani o'qilgan qilishda xatolik." }),
  });
  const archive = useMutation({
    mutationFn: (id: string) => apiClient.shopNotifications.archive(id),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['shop-notifications'] }),
  });

  return (
    <section className="divide-y divide-ink-200 rounded-md border border-ink-200 bg-[#dfe8df]">
      {notifications.map((notification) => (
        <article className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between" key={notification.id}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-md px-2 py-1 text-xs font-semibold ${notification.isRead ? 'bg-ink-100 text-ink-700' : 'bg-brand-50 text-brand-800'}`}>{notification.event}</span>
              <span className="text-xs text-ink-500">{formatDateTime(notification.createdAt)}</span>
            </div>
            <h2 className="mt-2 font-semibold text-ink-950">{notification.title}</h2>
            <p className="mt-1 text-sm text-ink-600">{notification.message}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            {!notification.isRead ? <button className="icon-button" onClick={() => markRead.mutate(notification.id)} title="O'qildi" type="button"><CheckCircle2 size={16} /></button> : null}
            <button className="icon-button" onClick={() => archive.mutate(notification.id)} title="Arxiv" type="button"><X size={16} /></button>
          </div>
        </article>
      ))}
    </section>
  );
}

function PageShell({ title, eyebrow, action, children }: { title: string; eyebrow: string; action?: { label: string; icon: typeof Plus; onClick: () => void }; children: ReactNode }) {
  const Icon = action?.icon;
  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink-950">{title}</h1>
        </div>
        {action && Icon ? (
          <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800" onClick={action.onClick} type="button">
            <Icon aria-hidden="true" size={18} />
            {action.label}
          </button>
        ) : null}
      </section>
      {children}
    </div>
  );
}

function Filters({ children }: { children: ReactNode }) {
  return <section className="grid gap-3 rounded-md border border-ink-200 bg-[#dfe8df] p-3 shadow-sm md:grid-cols-3">{children}</section>;
}

function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="relative block">
      <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" size={17} />
      <input className="field-input pl-9" onChange={(event) => onChange(event.target.value)} placeholder="Qidirish..." value={value} />
    </label>
  );
}

function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return (
    <select className="field-input" onChange={(event) => onChange(event.target.value)} value={value}>
      {label ? <option value="">{label}</option> : null}
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

function DateInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <input className="field-input" onChange={(event) => onChange(event.target.value)} type="date" value={value} />;
}

function DataState({ loading, error, total, empty, onRetry }: { loading: boolean; error: boolean; total: number; empty: string; onRetry: () => void }) {
  if (loading) return <div className="h-72 animate-pulse rounded-md border border-ink-200 bg-[#dfe8df]" />;
  if (error) {
    return (
      <section className="rounded-md border border-petal-100 bg-petal-50 p-5 text-sm text-petal-700">
        <p className="font-semibold">Ma'lumotlarni yuklab bo'lmadi.</p>
        <button className="mt-3 inline-flex items-center gap-2 rounded-md bg-petal-600 px-4 py-2 text-sm font-semibold text-white" onClick={onRetry} type="button">
          <RefreshCcw size={16} /> Qayta urinish
        </button>
      </section>
    );
  }
  if (!total) {
    return (
      <section className="rounded-md border border-dashed border-ink-200 bg-[#dfe8df] p-8 text-center">
        <ReceiptText aria-hidden="true" className="mx-auto text-ink-500" size={24} />
        <p className="mt-3 text-sm font-semibold text-ink-700">{empty}</p>
      </section>
    );
  }
  return null;
}

function ResponsiveTable({ columns, rows }: { columns: string[]; rows: Array<{ key: string; cells: ReactNode[]; mobileTitle: string; mobileMeta: string }> }) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="border-b border-ink-200 text-xs uppercase text-ink-500">
            <tr>{columns.map((column) => <th className="px-4 py-3 font-semibold" key={column}>{column}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-ink-200">
            {rows.map((row) => <tr className="hover:bg-[#eef3ed]" key={row.key}>{row.cells.map((cell, index) => <td className="px-4 py-3 text-ink-700" key={index}>{cell}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 p-3 lg:hidden">
        {rows.map((row) => (
          <article className="rounded-md border border-ink-200 bg-[#f8faf7] p-3" key={row.key}>
            <p className="font-semibold text-ink-950">{row.mobileTitle}</p>
            <p className="mt-1 text-sm text-ink-600">{row.mobileMeta}</p>
          </article>
        ))}
      </div>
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

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl scrollbar-hidden">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-ink-950">{title}</h2>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish"><X size={17} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

const darkInputClass = 'h-10 w-full rounded-md border border-ink-200 bg-[#f8faf7] px-3 text-sm text-ink-950 outline-none transition placeholder:text-ink-500 focus:border-brand-700 disabled:cursor-not-allowed disabled:opacity-70';

function DarkSalesModal({ title, maxWidth, children, onClose }: { title: string; maxWidth: string; children: ReactNode; onClose: () => void }) {
  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/45 px-2 py-4 sm:px-4" role="dialog">
      <section className={`relative max-h-[94vh] w-full ${maxWidth} overflow-y-auto rounded-md border border-ink-200 bg-[#dfe8df] text-ink-950 shadow-2xl scrollbar-hidden`}>
        <div className="grid grid-cols-3" aria-hidden="true">
          <div className="h-1 bg-brand-700" />
          <div className="h-1 bg-petal-600" />
          <div className="h-1 bg-sun-600" />
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-ink-200 px-4 py-3 sm:px-5">
          <h2 className="text-lg font-semibold text-ink-950">{title}</h2>
          <button className="flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 text-ink-700 hover:bg-[#cbd9ce] hover:text-ink-950" onClick={onClose} type="button" aria-label="Yopish">
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function DarkField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

function PhoneInput({ value, onChange, fullValue = false }: { value: string; onChange: (value: string) => void; fullValue?: boolean }) {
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
          onChange(fullValue && next ? `+998${next}` : next);
        }}
        placeholder="901234567"
        value={localValue}
      />
    </div>
  );
}

function DebtPreview({ amount }: { amount: number }) {
  return (
    <div className="rounded-md border border-brand-200 bg-brand-50 p-3">
      <p className="text-sm font-semibold text-brand-800">Qolgan qarz</p>
      <p className="mt-1 text-xl font-semibold text-brand-900">{money(String(amount))}</p>
    </div>
  );
}

function ModalActions({ pending, submitLabel, onClose }: { pending: boolean; submitLabel: string; onClose: () => void }) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <button className="h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-ink-700" disabled={pending} onClick={onClose} type="button">Bekor qilish</button>
      <button className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70" disabled={pending} type="submit">{pending ? 'Saqlanmoqda...' : submitLabel}</button>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-ink-700">{label}{required ? ' *' : ''}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

function SummaryStrip({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <div className="rounded-md border border-ink-200 bg-[#dfe8df] p-4" key={item.label}>
          <p className="text-xs font-semibold uppercase text-ink-500">{item.label}</p>
          <p className="mt-2 text-xl font-semibold text-ink-950">{item.value}</p>
        </div>
      ))}
    </section>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="text-lg font-semibold text-ink-950">{title}</h2>;
}

function useDebouncedFilter(initial: string) {
  const [value, setValue] = useState(initial);
  const [debounced, setDebounced] = useState(initial);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), 350);
    return () => window.clearTimeout(timeout);
  }, [value]);
  return { value, debounced, setValue };
}

async function invalidateOps(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['sales'] }),
    queryClient.invalidateQueries({ queryKey: ['orders'] }),
    queryClient.invalidateQueries({ queryKey: ['payments'] }),
    queryClient.invalidateQueries({ queryKey: ['debts'] }),
    queryClient.invalidateQueries({ queryKey: ['inventory'] }),
    queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }),
    queryClient.invalidateQueries({ queryKey: ['expenses'] }),
    queryClient.invalidateQueries({ queryKey: ['reports'] }),
    queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] }),
    queryClient.invalidateQueries({ queryKey: ['shop-notifications'] }),
    queryClient.invalidateQueries({ queryKey: ['crm-notification-count'] }),
  ]);
}

function resolveRange(range: string, customFrom: string, customTo: string) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  if (range === 'yesterday') {
    start.setDate(start.getDate() - 1);
    end.setDate(end.getDate() - 1);
  } else if (range === '7' || range === '30') {
    start.setDate(start.getDate() - Number(range) + 1);
  } else if (range === 'month') {
    start.setDate(1);
  } else if (range === 'custom') {
    return { from: dateStart(customFrom), to: dateEnd(customTo) };
  }
  return { from: dateStart(start.toISOString().slice(0, 10)), to: dateEnd(end.toISOString().slice(0, 10)) };
}

function dateStart(value: string) {
  return value ? new Date(`${value}T00:00:00`).toISOString() : undefined;
}

function dateEnd(value: string) {
  return value ? new Date(`${value}T23:59:59`).toISOString() : undefined;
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

function formatNumberInput(value: string) {
  return value.replace(/[^\d.]/g, '');
}

function formatSignedNumberInput(value: string) {
  return value.replace(/[^\d.-]/g, '');
}

function money(value: string) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return `${new Intl.NumberFormat('uz-UZ').format(numeric)} so'm`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('uz-UZ');
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' });
}

function firstError(error: unknown) {
  const details = (error as { details?: { errors?: Record<string, string>; message?: string } }).details;
  return details?.errors ? Object.values(details.errors)[0] : details?.message;
}

function joinNote(parts: Array<string | undefined>) {
  const value = parts.filter(Boolean).join('\n');
  return value || undefined;
}

function uzPhoneLocalDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  return local.slice(0, 9);
}

function toDatetimeLocalValue(date: Date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}
