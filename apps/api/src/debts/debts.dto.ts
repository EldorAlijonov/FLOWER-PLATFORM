import { z } from 'zod';

const idSchema = z.string().uuid();
const debtStatusValues = ['OPEN', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'] as const;

export const listDebtsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(debtStatusValues).optional(),
  customerId: idSchema.optional(),
  dueBefore: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
});

export type ListDebtsQuery = z.infer<typeof listDebtsQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};

  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }

  return errors;
}
