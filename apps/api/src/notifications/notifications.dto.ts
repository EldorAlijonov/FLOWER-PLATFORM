import { z } from 'zod';

export const notificationTypeValues = ['INFO', 'SUCCESS', 'WARNING', 'ERROR', 'SECURITY'] as const;
export const notificationCategoryValues = [
  'SHOP',
  'SUBSCRIPTION',
  'SECURITY',
  'SYSTEM',
  'USER',
  'PAYMENT',
] as const;
export const notificationStatusValues = [
  'all',
  'unread',
  'read',
  'important',
  'archived',
] as const;

export const maxNotificationListLimit = 100;

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(maxNotificationListLimit).default(20),
  type: z.enum(notificationTypeValues).optional(),
  category: z.enum(notificationCategoryValues).optional(),
  status: z.enum(notificationStatusValues).default('all'),
  q: z.string().trim().max(160).optional(),
});

export const updateNotificationImportantSchema = z.object({
  isImportant: z.boolean().optional(),
});

export const updateNotificationPreferenceSchema = z.object({
  enabled: z.boolean(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type NotificationTypeInput = (typeof notificationTypeValues)[number];
export type NotificationCategoryInput = (typeof notificationCategoryValues)[number];

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};

  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) {
      errors[field] = messages[0];
    }
  }

  return errors;
}
