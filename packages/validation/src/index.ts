import { z } from 'zod';

export const idSchema = z.string().uuid();

export const phoneSchema = z.string().min(3).max(32);

export const shopNameSchema = z.string().min(2).max(120);

export const productStatusValues = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
export const productUnitValues = ['PIECE', 'BOUQUET', 'BOX', 'PACK'] as const;

export const decimalMoneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.");

export const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .optional();

export const productCategoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Kategoriya nomini kiriting.').max(120),
  description: optionalTextSchema,
});

export const productCategoryUpdateSchema = productCategoryCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(1, 'Mahsulot nomini kiriting.').max(160),
  description: optionalTextSchema,
  categoryId: idSchema,
  sku: optionalTextSchema,
  barcode: optionalTextSchema,
  salePrice: decimalMoneySchema,
  costPrice: decimalMoneySchema,
  unit: z.enum(productUnitValues),
  status: z.enum(productStatusValues).default('ACTIVE'),
  imageUrl: optionalTextSchema,
  lowStockThreshold: z.coerce
    .number()
    .int()
    .min(0, 'Kam qoldi chegarasi 0 dan kichik bolmasin.')
    .optional()
    .nullable(),
});

export const productUpdateSchema = productCreateSchema.partial();

export const productListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  categoryId: idSchema.optional(),
  status: z.enum(productStatusValues).optional().default('ACTIVE'),
  sortBy: z.enum(['name', 'salePrice', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type ProductCategoryCreateInput = z.infer<typeof productCategoryCreateSchema>;
export type ProductCategoryUpdateInput = z.infer<typeof productCategoryUpdateSchema>;

export const customerStatusValues = ['ACTIVE', 'ARCHIVED'] as const;

export function normalizeUzPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  const normalized = digits.length === 9 ? `998${digits}` : digits;
  return normalized.startsWith('998') && normalized.length === 12 ? `+${normalized}` : '';
}

export const uzPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Telefon raqamni kiriting.')
  .transform(normalizeUzPhone)
  .refine((value) => /^\+998\d{9}$/.test(value), "Telefon raqamni to'g'ri kiriting.");

export const optionalUzPhoneSchema = z
  .string()
  .trim()
  .transform((value) => (value ? normalizeUzPhone(value) : undefined))
  .refine((value) => value === undefined || /^\+998\d{9}$/.test(value), "Telefon raqamni to'g'ri kiriting.")
  .optional();

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, 'Ismni kiriting.').max(160),
  phone: uzPhoneSchema,
  secondaryPhone: optionalUzPhoneSchema,
  address: optionalTextSchema,
  note: optionalTextSchema,
  birthday: z
    .string()
    .trim()
    .transform((value) => (value ? value : undefined))
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Tug'ilgan kunni to'g'ri kiriting.")
    .refine((value) => !value || new Date(value) <= new Date(), "Tug'ilgan kun kelajakda bo'lmasin.")
    .optional(),
});

export const customerUpdateSchema = customerCreateSchema.partial();

export const customerListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(customerStatusValues).optional().default('ACTIVE'),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;

export const orderStatusValues = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'COMPLETED',
  'CANCELLED',
] as const;
export const fulfillmentTypeValues = ['PICKUP', 'DELIVERY'] as const;

export const orderItemSchema = z.object({
  productId: idSchema.optional(),
  productNameSnapshot: z.string().trim().min(1).max(180).optional(),
  quantity: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).replace(/\s/g, '').trim())
    .refine((value) => /^\d+(\.\d{1,3})?$/.test(value), "Miqdorni to'g'ri kiriting.")
    .refine((value) => Number(value) > 0, 'Miqdor 0 dan katta bolsin.'),
  unitPrice: decimalMoneySchema.optional(),
  note: optionalTextSchema,
});

export const createOrderSchema = z.object({
  customerId: idSchema.optional().nullable(),
  fulfillmentType: z.enum(fulfillmentTypeValues),
  scheduledAt: z.string().datetime(),
  deliveryAddress: optionalTextSchema,
  discount: decimalMoneySchema.default('0'),
  paidAmount: decimalMoneySchema.default('0'),
  note: optionalTextSchema,
  items: z.array(orderItemSchema).min(1),
});

export const updateOrderSchema = createOrderSchema.partial().extend({
  items: z.array(orderItemSchema).min(1).optional(),
});

export type OrderStatus = (typeof orderStatusValues)[number];
export type FulfillmentType = (typeof fulfillmentTypeValues)[number];
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
