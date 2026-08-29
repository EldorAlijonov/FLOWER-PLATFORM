import { z } from 'zod';

const eventValues = [
  'NEW_ORDER',
  'ORDER_DUE',
  'ORDER_READY',
  'LOW_STOCK',
  'DEBT_DUE',
  'PAYMENT_RECEIVED',
  'SECURITY',
  'SYSTEM',
] as const;

export const listShopNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  event: z.enum(eventValues).optional(),
  status: z.enum(['all', 'unread', 'read', 'archived']).default('all'),
});

export type ListShopNotificationsQuery = z.infer<typeof listShopNotificationsQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
