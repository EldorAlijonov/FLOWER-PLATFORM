import { z } from 'zod';
import { paymentMethodValues } from '../sales/sales.dto';

const idSchema = z.string().uuid();
const moneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.")
  .refine((value) => Number(value) > 0, "To'lov 0 dan katta bo'lsin.");

export const createPaymentSchema = z
  .object({
    customerId: idSchema.optional(),
    orderId: idSchema.optional(),
    saleId: idSchema.optional(),
    debtId: idSchema.optional(),
    amount: moneySchema,
    method: z.enum(paymentMethodValues).default('CASH'),
    reference: z.string().trim().max(120).optional(),
  })
  .refine((value) => Boolean(value.orderId || value.saleId || value.debtId || value.customerId), {
    message: "To'lov bog'lanadigan obyektni tanlang.",
    path: ['debtId'],
  });

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  customerId: idSchema.optional(),
  method: z.enum(paymentMethodValues).optional(),
  status: z.enum(['COMPLETED', 'CANCELLED']).optional(),
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};

  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }

  return errors;
}
