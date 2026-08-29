import { z } from 'zod';
import { paymentMethodValues } from '../sales/sales.dto';

const expenseStatusValues = ['ACTIVE', 'CANCELLED'] as const;
const expenseCategoryValues = [
  'FLOWER_PURCHASE',
  'PACKAGING',
  'DELIVERY',
  'SALARY',
  'RENT',
  'UTILITY',
  'MARKETING',
  'OTHER',
] as const;

const moneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.")
  .refine((value) => Number(value) > 0, 'Summa 0 dan katta bolsin.');

export const expenseCreateSchema = z.object({
  category: z.enum(expenseCategoryValues).or(z.string().trim().min(1).max(80)),
  amount: moneySchema,
  description: z.string().trim().max(240).optional(),
  paymentMethod: z.enum(paymentMethodValues).default('CASH'),
  expenseDate: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri."),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export const listExpensesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  category: z.string().trim().max(80).optional(),
  status: z.enum(expenseStatusValues).optional().default('ACTIVE'),
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
});

export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
