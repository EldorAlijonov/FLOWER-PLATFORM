import type {
  ListProductsQuery,
  Product,
  ProductCategory,
  ProductInput,
  ProductStatus,
  ProductUnit,
} from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Eye,
  Image,
  MoreVertical,
  PackagePlus,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState, type ReactNode } from 'react';
import { CrmConfirmModal } from '../../components/app/CrmConfirmModal';
import { useToast } from '../../components/notifications/ToastProvider';
import { apiClient } from '../../lib/api-client';
import { useCurrentShop } from '../../lib/current-shop';

const statusOptions: Array<{ label: string; value: ProductStatus }> = [
  { label: 'Faol', value: 'ACTIVE' },
  { label: 'Faol emas', value: 'INACTIVE' },
  { label: 'Arxivlangan', value: 'ARCHIVED' },
];

const unitOptions: Array<{ label: string; value: ProductUnit }> = [
  { label: 'Dona', value: 'PIECE' },
  { label: 'Buket', value: 'BOUQUET' },
  { label: 'Quti', value: 'BOX' },
  { label: "To'plam", value: 'PACK' },
];

const sortOptions: Array<{ label: string; value: string }> = [
  { label: 'Yangi yaratilgan', value: 'createdAt:desc' },
  { label: 'Eski yaratilgan', value: 'createdAt:asc' },
  { label: 'Nomi A-Z', value: 'name:asc' },
  { label: 'Nomi Z-A', value: 'name:desc' },
  { label: 'Narxi yuqori', value: 'salePrice:desc' },
  { label: 'Narxi past', value: 'salePrice:asc' },
  { label: 'Yaqinda yangilangan', value: 'updatedAt:desc' },
];

const emptyForm: ProductFormValues = {
  name: '',
  description: '',
  categoryId: '',
  sku: '',
  barcode: '',
  salePrice: '',
  costPrice: '',
  unit: 'PIECE',
  status: 'ACTIVE',
  imageUrl: '',
  lowStockThreshold: '',
};

type ProductFormValues = {
  name: string;
  description: string;
  categoryId: string;
  sku: string;
  barcode: string;
  salePrice: string;
  costPrice: string;
  unit: ProductUnit;
  status: ProductStatus;
  imageUrl: string;
  lowStockThreshold: string;
};

type FieldErrors = Partial<Record<keyof ProductFormValues | 'categoryName', string>>;

type ProductModalState =
  | { type: 'create' }
  | { type: 'edit'; product: Product }
  | { type: 'detail'; product: Product }
  | null;

type ConfirmState = { type: 'archive' | 'restore'; product: Product } | null;

export function ProductsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { permissions } = useCurrentShop();
  const canCreate = permissions.includes('products.create');
  const canUpdate = permissions.includes('products.update');
  const canArchive = permissions.includes('products.archive');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<ProductStatus>('ACTIVE');
  const [sort, setSort] = useState('createdAt:desc');
  const [modal, setModal] = useState<ProductModalState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [q]);

  const [sortBy, sortOrder] = sort.split(':') as [
    NonNullable<ListProductsQuery['sortBy']>,
    NonNullable<ListProductsQuery['sortOrder']>,
  ];
  const query: ListProductsQuery = {
    page,
    limit: 20,
    q: debouncedQ || undefined,
    categoryId: categoryId || undefined,
    status,
    sortBy,
    sortOrder,
  };
  const productsQuery = useQuery({
    queryKey: ['products', query],
    queryFn: () => apiClient.products.list(query),
  });
  const categoriesQuery = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => apiClient.productCategories.list(),
  });
  const archiveMutation = useMutation({
    mutationFn: (product: Product) => apiClient.products.archive(product.id),
    onSuccess: async () => {
      setConfirm(null);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success({ title: 'Mahsulot arxivlandi.' });
    },
    onError: () => toast.error({ title: 'Mahsulotni arxivlashda xatolik yuz berdi.' }),
  });
  const restoreMutation = useMutation({
    mutationFn: (product: Product) => apiClient.products.restore(product.id),
    onSuccess: async () => {
      setConfirm(null);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success({ title: 'Mahsulot tiklandi.' });
    },
    onError: () => toast.error({ title: 'Mahsulotni tiklashda xatolik yuz berdi.' }),
  });

  const categories = categoriesQuery.data?.items ?? [];
  const products = productsQuery.data?.items ?? [];
  const isFiltered = Boolean(debouncedQ || categoryId || status !== 'ACTIVE');

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            CRM products
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink-950">Mahsulotlar</h1>
        </div>
        {canCreate ? (
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
            onClick={() => setModal({ type: 'create' })}
            type="button"
          >
            <PackagePlus aria-hidden="true" size={18} />
            Mahsulot qo'shish
          </button>
        ) : null}
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-3 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_220px_180px_220px]">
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
              setCategoryId(event.target.value);
              setPage(1);
            }}
            value={categoryId}
          >
            <option value="">Barcha kategoriyalar</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-ink-200 bg-[#f8faf7] px-3 text-sm outline-none focus:border-brand-700"
            onChange={(event) => {
              setStatus(event.target.value as ProductStatus);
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

      {productsQuery.isLoading ? <ProductsSkeleton /> : null}
      {productsQuery.isError ? <ProductsError onRetry={() => productsQuery.refetch()} /> : null}
      {!productsQuery.isLoading && !productsQuery.isError && products.length === 0 ? (
        <ProductsEmpty canCreate={canCreate} isFiltered={isFiltered} onCreate={() => setModal({ type: 'create' })} />
      ) : null}
      {products.length > 0 ? (
        <ProductsList
          canArchive={canArchive}
          canUpdate={canUpdate}
          products={products}
          onArchive={(product) => setConfirm({ type: 'archive', product })}
          onDetail={(product) => setModal({ type: 'detail', product })}
          onEdit={(product) => setModal({ type: 'edit', product })}
          onRestore={(product) => setConfirm({ type: 'restore', product })}
        />
      ) : null}

      {productsQuery.data ? (
        <Pagination
          page={productsQuery.data.pagination.page}
          totalPages={productsQuery.data.pagination.totalPages}
          onPage={setPage}
        />
      ) : null}

      {modal?.type === 'create' || modal?.type === 'edit' ? (
        <ProductFormModal
          categories={categories}
          mode={modal.type}
          onClose={() => setModal(null)}
          product={modal.type === 'edit' ? modal.product : undefined}
          onSaved={async (message) => {
            setModal(null);
            await queryClient.invalidateQueries({ queryKey: ['products'] });
            await queryClient.invalidateQueries({ queryKey: ['product-categories'] });
            toast.success({ title: message });
          }}
        />
      ) : null}
      {modal?.type === 'detail' ? <ProductDetailModal onClose={() => setModal(null)} product={modal.product} /> : null}
      <CrmConfirmModal
        confirmLabel={confirm?.type === 'restore' ? 'Tiklash' : 'Arxivlash'}
        message={
          confirm
            ? confirm.type === 'restore'
              ? `"${confirm.product.name}" mahsulotini faol holatga qaytarasiz.`
              : `"${confirm.product.name}" mahsulotini arxivlamoqchimisiz? Mahsulot o'chirilmaydi va tarixda saqlanadi.`
            : ''
        }
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.type === 'restore') restoreMutation.mutate(confirm.product);
          else archiveMutation.mutate(confirm.product);
        }}
        open={Boolean(confirm)}
        pending={archiveMutation.isPending || restoreMutation.isPending}
        title={confirm?.type === 'restore' ? 'Mahsulotni tiklash' : 'Mahsulotni arxivlash'}
      />
    </div>
  );
}

function ProductsList({
  products,
  canUpdate,
  canArchive,
  onDetail,
  onEdit,
  onArchive,
  onRestore,
}: {
  products: Product[];
  canUpdate: boolean;
  canArchive: boolean;
  onDetail: (product: Product) => void;
  onEdit: (product: Product) => void;
  onArchive: (product: Product) => void;
  onRestore: (product: Product) => void;
}) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-ink-200 text-xs uppercase text-ink-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Rasm</th>
              <th className="px-4 py-3 font-semibold">Mahsulot</th>
              <th className="px-4 py-3 font-semibold">Kategoriya</th>
              <th className="px-4 py-3 font-semibold">SKU</th>
              <th className="px-4 py-3 font-semibold">Tannarx</th>
              <th className="px-4 py-3 font-semibold">Sotuv narxi</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Amallar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200">
            {products.map((product) => (
              <tr className="hover:bg-[#eef3ed]" key={product.id}>
                <td className="px-4 py-3"><ProductImage product={product} /></td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink-950">{product.name}</p>
                  <p className="mt-1 text-xs text-ink-500">{product.barcode || 'Barcode yoq'}</p>
                </td>
                <td className="px-4 py-3 text-ink-600">{product.category.name}</td>
                <td className="px-4 py-3 text-ink-600">{product.sku || '-'}</td>
                <td className="px-4 py-3 text-ink-600">{formatMoney(product.costPrice)} so'm</td>
                <td className="px-4 py-3 font-semibold text-ink-950">{formatMoney(product.salePrice)} so'm</td>
                <td className="px-4 py-3"><StatusBadge status={product.status} /></td>
                <td className="px-4 py-3">
                  <ProductActions
                    canArchive={canArchive}
                    canUpdate={canUpdate}
                    product={product}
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
        {products.map((product) => (
          <article className="rounded-md border border-ink-200 bg-[#f8faf7] p-3" key={product.id}>
            <div className="flex gap-3">
              <ProductImage product={product} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-950">{product.name}</p>
                <p className="mt-1 text-sm text-ink-500">{product.category.name}</p>
                <p className="mt-3 text-lg font-semibold text-ink-950">{formatMoney(product.salePrice)} so'm</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <StatusBadge status={product.status} />
                  <ProductActions
                    canArchive={canArchive}
                    canUpdate={canUpdate}
                    product={product}
                    onArchive={onArchive}
                    onDetail={onDetail}
                    onEdit={onEdit}
                    onRestore={onRestore}
                  />
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ProductActions({
  product,
  canUpdate,
  canArchive,
  onDetail,
  onEdit,
  onArchive,
  onRestore,
}: {
  product: Product;
  canUpdate: boolean;
  canArchive: boolean;
  onDetail: (product: Product) => void;
  onEdit: (product: Product) => void;
  onArchive: (product: Product) => void;
  onRestore: (product: Product) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button className="icon-button" title="Ko'rish" onClick={() => onDetail(product)} type="button">
        <Eye aria-hidden="true" size={16} />
      </button>
      {canUpdate ? (
        <button className="icon-button" title="Tahrirlash" onClick={() => onEdit(product)} type="button">
          <Pencil aria-hidden="true" size={16} />
        </button>
      ) : null}
      {canArchive && product.status !== 'ARCHIVED' ? (
        <button className="icon-button" title="Arxivlash" onClick={() => onArchive(product)} type="button">
          <Archive aria-hidden="true" size={16} />
        </button>
      ) : null}
      {canArchive && product.status === 'ARCHIVED' ? (
        <button className="icon-button" title="Tiklash" onClick={() => onRestore(product)} type="button">
          <RotateCcw aria-hidden="true" size={16} />
        </button>
      ) : null}
    </div>
  );
}

function ProductFormModal({
  mode,
  product,
  categories,
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  product?: Product;
  categories: ProductCategory[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ProductFormValues>(() => productToForm(product));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [categoryName, setCategoryName] = useState('');
  const createMutation = useMutation({
    mutationFn: (body: ProductInput) => apiClient.products.create(body),
    onSuccess: () => onSaved('Mahsulot yaratildi.'),
    onError: (error) => {
      setFieldErrors(extractFieldErrors(error));
      toast.error({ title: 'Mahsulotni saqlashda xatolik yuz berdi.' });
    },
  });
  const updateMutation = useMutation({
    mutationFn: (body: ProductInput) => apiClient.products.update(product?.id ?? '', body),
    onSuccess: () => onSaved('Mahsulot yangilandi.'),
    onError: (error) => {
      setFieldErrors(extractFieldErrors(error));
      toast.error({ title: 'Mahsulotni saqlashda xatolik yuz berdi.' });
    },
  });
  const createCategoryMutation = useMutation({
    mutationFn: (name: string) => apiClient.productCategories.create({ name }),
    onSuccess: async (category) => {
      setCategoryName('');
      setValues((current) => ({ ...current, categoryId: category.id }));
      await queryClient.invalidateQueries({ queryKey: ['product-categories'] });
      toast.success({ title: 'Kategoriya yaratildi.' });
    },
    onError: (error) => setFieldErrors(extractFieldErrors(error)),
  });
  const pending = createMutation.isPending || updateMutation.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    const errors = validateForm(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const body: ProductInput = {
      name: values.name.trim(),
      description: cleanOptional(values.description),
      categoryId: values.categoryId,
      sku: cleanOptional(values.sku),
      barcode: cleanOptional(values.barcode),
      salePrice: normalizeMoney(values.salePrice),
      costPrice: normalizeMoney(values.costPrice),
      unit: values.unit,
      status: values.status,
      imageUrl: cleanOptional(values.imageUrl),
      lowStockThreshold: values.lowStockThreshold ? Number(values.lowStockThreshold) : null,
    };

    if (mode === 'create') createMutation.mutate(body);
    else updateMutation.mutate(body);
  }

  function setValue<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative flex max-h-[92vh] w-full max-w-3xl flex-col rounded-md border border-ink-200 bg-[#dfe8df] shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-ink-950">
            {mode === 'create' ? "Mahsulot qo'shish" : 'Mahsulotni tahrirlash'}
          </h2>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish">
            <X aria-hidden="true" size={17} />
          </button>
        </div>
        <form className="overflow-y-auto p-5 scrollbar-hidden" onSubmit={submit}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Mahsulot nomi" error={fieldErrors.name} required>
              <input className="field-input" value={values.name} onChange={(event) => setValue('name', event.target.value)} />
            </Field>
            <Field label="Kategoriya" error={fieldErrors.categoryId} required>
              <select className="field-input" value={values.categoryId} onChange={(event) => setValue('categoryId', event.target.value)}>
                <option value="">Tanlang</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <Field label="Yangi kategoriya" error={fieldErrors.categoryName}>
                  <input className="field-input" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
                </Field>
                <button
                  className="mt-6 h-10 rounded-md border border-ink-200 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60 sm:mt-6"
                  disabled={!categoryName.trim() || createCategoryMutation.isPending}
                  onClick={() => createCategoryMutation.mutate(categoryName.trim())}
                  type="button"
                >
                  Qo'shish
                </button>
              </div>
            </div>
            <Field label="SKU" error={fieldErrors.sku}>
              <input className="field-input" value={values.sku} onChange={(event) => setValue('sku', event.target.value)} />
            </Field>
            <Field label="Barcode" error={fieldErrors.barcode}>
              <input className="field-input" value={values.barcode} onChange={(event) => setValue('barcode', event.target.value)} />
            </Field>
            <Field label="Tannarx" error={fieldErrors.costPrice} required>
              <input className="field-input" inputMode="numeric" value={values.costPrice} onChange={(event) => setValue('costPrice', formatMoneyInput(event.target.value))} />
            </Field>
            <Field label="Sotuv narxi" error={fieldErrors.salePrice} required>
              <input className="field-input" inputMode="numeric" value={values.salePrice} onChange={(event) => setValue('salePrice', formatMoneyInput(event.target.value))} />
            </Field>
            <Field label="O'lchov birligi" error={fieldErrors.unit} required>
              <select className="field-input" value={values.unit} onChange={(event) => setValue('unit', event.target.value as ProductUnit)}>
                {unitOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
            <Field label="Status" error={fieldErrors.status}>
              <select className="field-input" value={values.status} onChange={(event) => setValue('status', event.target.value as ProductStatus)}>
                {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
            <Field label="Kam qoldi chegarasi" error={fieldErrors.lowStockThreshold}>
              <input className="field-input" inputMode="numeric" value={values.lowStockThreshold} onChange={(event) => setValue('lowStockThreshold', event.target.value.replace(/\D/g, ''))} />
            </Field>
            <Field label="Rasm URL" error={fieldErrors.imageUrl}>
              <input className="field-input" value={values.imageUrl} onChange={(event) => setValue('imageUrl', event.target.value)} />
            </Field>
            <div className="md:col-span-2">
              <Field label="Tavsif" error={fieldErrors.description}>
                <textarea className="field-input min-h-24 py-2" value={values.description} onChange={(event) => setValue('description', event.target.value)} />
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

function ProductDetailModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const margin = Number(product.salePrice) - Number(product.costPrice);

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6" role="dialog">
      <button aria-label="Yopish" className="absolute inset-0 bg-ink-950/45" onClick={onClose} type="button" />
      <section className="relative w-full max-w-2xl rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-4">
            <ProductImage large product={product} />
            <div>
              <h2 className="text-xl font-semibold text-ink-950">{product.name}</h2>
              <p className="mt-1 text-sm text-ink-500">{product.category.name}</p>
            </div>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Yopish">
            <X aria-hidden="true" size={17} />
          </button>
        </div>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <Info label="SKU" value={product.sku || '-'} />
          <Info label="Barcode" value={product.barcode || '-'} />
          <Info label="Tannarx" value={`${formatMoney(product.costPrice)} so'm`} />
          <Info label="Sotuv narxi" value={`${formatMoney(product.salePrice)} so'm`} />
          <Info label="Taxminiy marja" value={`${formatMoney(String(margin))} so'm`} />
          <Info label="Status" value={statusLabel(product.status)} />
          <Info label="Created" value={new Date(product.createdAt).toLocaleString('uz-UZ')} />
          <Info label="Updated" value={new Date(product.updatedAt).toLocaleString('uz-UZ')} />
        </dl>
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

function ProductImage({ product, large = false }: { product: Product; large?: boolean }) {
  const size = large ? 'h-20 w-20' : 'h-12 w-12';
  if (product.imageUrl) {
    return <img alt="" className={`${size} rounded-md object-cover`} src={product.imageUrl} />;
  }

  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-md bg-[#cbd9ce] text-ink-500`}>
      <Image aria-hidden="true" size={large ? 26 : 18} />
    </span>
  );
}

function StatusBadge({ status }: { status: ProductStatus }) {
  const className =
    status === 'ACTIVE'
      ? 'bg-brand-50 text-brand-800'
      : status === 'INACTIVE'
        ? 'bg-sun-50 text-sun-700'
        : 'bg-ink-100 text-ink-700';

  return <span className={`rounded-md px-2 py-1 text-xs font-semibold ${className}`}>{statusLabel(status)}</span>;
}

function ProductsSkeleton() {
  return <div className="h-80 animate-pulse rounded-md border border-ink-200 bg-[#dfe8df]" />;
}

function ProductsError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-5 text-sm text-petal-700">
      <p className="font-semibold">Mahsulotlarni yuklab bo'lmadi.</p>
      <button className="mt-3 rounded-md bg-petal-600 px-4 py-2 text-sm font-semibold text-white" onClick={onRetry} type="button">
        Qayta urinish
      </button>
    </section>
  );
}

function ProductsEmpty({ isFiltered, canCreate, onCreate }: { isFiltered: boolean; canCreate: boolean; onCreate: () => void }) {
  return (
    <section className="rounded-md border border-dashed border-ink-200 bg-[#dfe8df] p-8 text-center">
      <MoreVertical aria-hidden="true" className="mx-auto text-ink-500" size={24} />
      <h2 className="mt-3 text-lg font-semibold text-ink-950">
        {isFiltered ? "Qidiruv bo'yicha mahsulot topilmadi." : "Hozircha mahsulotlar yo'q."}
      </h2>
      <p className="mt-1 text-sm text-ink-500">
        {isFiltered ? "Filterlarni o'zgartirib qayta urinib ko'ring." : "Birinchi mahsulotingizni qo'shing."}
      </p>
      {canCreate && !isFiltered ? (
        <button className="mt-5 rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800" onClick={onCreate} type="button">
          Mahsulot qo'shish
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
      <dd className="mt-1 text-sm font-semibold text-ink-950">{value}</dd>
    </div>
  );
}

function productToForm(product?: Product): ProductFormValues {
  if (!product) return emptyForm;

  return {
    name: product.name,
    description: product.description ?? '',
    categoryId: product.categoryId,
    sku: product.sku ?? '',
    barcode: product.barcode ?? '',
    salePrice: formatMoneyInput(product.salePrice),
    costPrice: formatMoneyInput(product.costPrice),
    unit: product.unit,
    status: product.status,
    imageUrl: product.imageUrl ?? '',
    lowStockThreshold: product.lowStockThreshold === null ? '' : String(product.lowStockThreshold),
  };
}

function validateForm(values: ProductFormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name.trim()) errors.name = 'Mahsulot nomini kiriting.';
  if (!values.categoryId) errors.categoryId = 'Kategoriya tanlang.';
  if (!normalizeMoney(values.costPrice)) errors.costPrice = 'Tannarxni kiriting.';
  if (!normalizeMoney(values.salePrice)) errors.salePrice = 'Sotuv narxini kiriting.';
  if (Number(normalizeMoney(values.costPrice)) < 0) errors.costPrice = 'Tannarx 0 dan kichik bolmasin.';
  if (Number(normalizeMoney(values.salePrice)) < 0) errors.salePrice = 'Sotuv narxi 0 dan kichik bolmasin.';
  if (values.lowStockThreshold && Number(values.lowStockThreshold) < 0) {
    errors.lowStockThreshold = 'Kam qoldi chegarasi 0 dan kichik bolmasin.';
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

function statusLabel(status: ProductStatus) {
  if (status === 'ACTIVE') return 'ACTIVE';
  if (status === 'INACTIVE') return 'INACTIVE';
  return 'ARCHIVED';
}
