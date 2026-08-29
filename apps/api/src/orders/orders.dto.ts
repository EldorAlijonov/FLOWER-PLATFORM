import { z } from 'zod';

export const orderStatusValues = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
] as const;

export const fulfillmentTypeValues = ['PICKUP', 'DELIVERY'] as const;

const idSchema = z.string().uuid();

const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .optional();

const moneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.");

const quantitySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,3})?$/.test(value), "Miqdorni to'g'ri kiriting.")
  .refine((value) => Number(value) > 0, 'Miqdor 0 dan katta bolsin.');

const futureDateSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Muddatni to'g'ri kiriting.")
  .refine((value) => new Date(value).getTime() > Date.now(), "Muddat o'tgan vaqt bo'lmasin.");

const orderItemInputSchema = z.object({
  productId: idSchema.optional(),
  productNameSnapshot: z.string().trim().min(1, 'Mahsulot nomini kiriting.').max(180).optional(),
  quantity: quantitySchema,
  unitPrice: moneySchema.optional(),
  note: optionalTextSchema,
});

export const orderCreateSchema = z
  .object({
    customerId: idSchema.optional().nullable(),
    fulfillmentType: z.enum(fulfillmentTypeValues),
    scheduledAt: futureDateSchema,
    deliveryAddress: optionalTextSchema,
    discount: moneySchema.default('0'),
    deliveryFee: moneySchema.optional(),
    paidAmount: moneySchema.default('0'),
    note: optionalTextSchema,
    items: z.array(orderItemInputSchema).min(1, 'Kamida bitta mahsulot qo‘shing.'),
  })
  .superRefine((value, context) => {
    if (value.fulfillmentType === 'DELIVERY' && !value.deliveryAddress) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryAddress'],
        message: 'Yetkazish manzilini kiriting.',
      });
    }
  });

export const orderUpdateSchema = z
  .object({
    customerId: idSchema.optional().nullable(),
    fulfillmentType: z.enum(fulfillmentTypeValues).optional(),
    scheduledAt: futureDateSchema.optional(),
    deliveryAddress: optionalTextSchema,
    discount: moneySchema.optional(),
    deliveryFee: moneySchema.optional(),
    paidAmount: moneySchema.optional(),
    note: optionalTextSchema,
    items: z.array(orderItemInputSchema).min(1, 'Kamida bitta mahsulot qo‘shing.').optional(),
  })
  .superRefine((value, context) => {
    if (value.fulfillmentType === 'DELIVERY' && !value.deliveryAddress) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryAddress'],
        message: 'Yetkazish manzilini kiriting.',
      });
    }
  });

export const orderStatusChangeSchema = z.object({
  status: z.enum(orderStatusValues),
});

export const orderCancelSchema = z.object({
  reason: optionalTextSchema,
});

export const orderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(orderStatusValues).optional(),
  customerId: idSchema.optional(),
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  fulfillmentType: z.enum(fulfillmentTypeValues).optional(),
  sortBy: z.enum(['orderNumber', 'scheduledAt', 'createdAt', 'total']).default('scheduledAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type OrderStatusChangeInput = z.infer<typeof orderStatusChangeSchema>;
export type OrderCancelInput = z.infer<typeof orderCancelSchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};

  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }

  return errors;
}
