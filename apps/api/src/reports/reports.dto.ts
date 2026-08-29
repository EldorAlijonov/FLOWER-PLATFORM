import { z } from 'zod';

export const reportRangeQuerySchema = z.object({
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Sana noto'g'ri.").optional(),
});

export type ReportRangeQuery = z.infer<typeof reportRangeQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
