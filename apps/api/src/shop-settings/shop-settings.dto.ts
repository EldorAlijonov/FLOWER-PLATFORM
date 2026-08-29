import { z } from 'zod';

export const updateShopSettingsSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(240).optional().nullable(),
  logoUrl: z.string().trim().url().max(500).optional().nullable(),
  workingHours: z.record(z.unknown()).optional().nullable(),
});

export type UpdateShopSettingsInput = z.infer<typeof updateShopSettingsSchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
