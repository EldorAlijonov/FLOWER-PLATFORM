import { z } from 'zod';

const idSchema = z.string().uuid();
export const inventoryMovementValues = [
  'PURCHASE',
  'SALE',
  'RETURN',
  'ADJUSTMENT',
  'WASTE',
  'RESERVATION',
  'RESERVATION_RELEASE',
] as const;

const quantitySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^-?\d+(\.\d{1,3})?$/.test(value), "Miqdorni to'g'ri kiriting.")
  .refine((value) => Number(value) !== 0, 'Miqdor 0 bolmasin.');

export const adjustInventorySchema = z.object({
  productId: idSchema,
  quantity: quantitySchema,
  reason: z.string().trim().min(1, 'Sababni kiriting.').max(180),
});

export const listInventoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  lowStock: z.coerce.boolean().optional(),
});

export const listInventoryMovementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  productId: idSchema.optional(),
  type: z.enum(inventoryMovementValues).optional(),
});

export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
export type ListInventoryQuery = z.infer<typeof listInventoryQuerySchema>;
export type ListInventoryMovementsQuery = z.infer<typeof listInventoryMovementsQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
