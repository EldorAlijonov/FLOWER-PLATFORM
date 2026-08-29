import { z } from 'zod';

export const paymentMethodValues = ['CASH', 'CARD', 'TRANSFER', 'ONLINE', 'OTHER'] as const;
export const saleStatusValues = ['COMPLETED', 'CANCELLED', 'REFUNDED'] as const;

const idSchema = z.string().uuid();
const moneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.");
const quantitySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,3})?$/.test(value), "Miqdorni to'g'ri kiriting.")
  .refine((value) => Number(value) > 0, 'Miqdor 0 dan katta bolsin.');
const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .optional();

export const saleItemSchema = z.object({
  productId: idSchema,
  quantity: quantitySchema,
  unitPrice: moneySchema.optional(),
});

export const createSaleSchema = z.object({
  customerId: idSchema.optional().nullable(),
  discount: moneySchema.default('0'),
  paidAmount: moneySchema.default('0'),
  paymentMethod: z.enum(paymentMethodValues).default('CASH'),
  note: optionalTextSchema,
  dueDate: z
    .string()
    .trim()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Muddatni to'g'ri kiriting.")
    .optional(),
  items: z.array(saleItemSchema).min(1, 'Kamida bitta mahsulot kiriting.').max(100),
});

export const listSalesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(saleStatusValues).optional(),
  customerId: idSchema.optional(),
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  sort: z.enum(['newest', 'oldest', 'total_desc', 'total_asc']).default('newest'),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};

  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }

  return errors;
}
