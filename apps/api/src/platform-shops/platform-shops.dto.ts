import { z } from 'zod';

export const shopPlanValues = ['START', 'BUSINESS', 'PRO'] as const;
export const shopStatusFilterValues = ['ACTIVE', 'BLOCKED', 'ARCHIVED'] as const;
export const subscriptionStatusValues = ['ACTIVE', 'EXPIRED', 'SUSPENDED'] as const;
export const shopSortValues = ['created_desc', 'created_asc', 'name_asc', 'name_desc'] as const;
export const shopSortInputValues = [
  ...shopSortValues,
  'newest',
  'oldest',
  'name_az',
  'name_za',
] as const;
export const platformAuditActionValues = [
  'SHOP_CREATED',
  'SHOP_UPDATED',
  'SHOP_BLOCKED',
  'SHOP_UNBLOCKED',
  'SHOP_ARCHIVED',
  'SHOP_UNARCHIVED',
  'OWNER_PASSWORD_RESET',
  'SHOP_SESSIONS_REVOKED',
  'SUBSCRIPTION_UPDATED',
  'SUBSCRIPTION_CREATED',
  'SUBSCRIPTION_CHANGED',
  'SUBSCRIPTION_EXTENDED',
  'SUBSCRIPTION_SUSPENDED',
  'PLAN_CREATED',
  'PLAN_UPDATED',
  'PLAN_ACTIVATED',
  'PLAN_DEACTIVATED',
  'PLATFORM_LOGIN_SUCCESS',
  'PLATFORM_LOGIN_FAILED',
  'PLATFORM_LOGIN_CHANGED',
  'PLATFORM_PASSWORD_CHANGED',
  'SESSION_REVOKED',
] as const;
export const platformAuditSortValues = ['newest', 'oldest'] as const;
export const maxPlatformShopListLimit = 100;
export const maxPlatformAuditListLimit = 100;

export const createPlatformShopSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Do'kon nomini kiriting.")
    .max(120, "Do'kon nomi 120 belgidan oshmasin."),
  ownerName: z
    .string()
    .trim()
    .min(1, 'Egasi ismini kiriting.')
    .max(120, 'Egasi ismi 120 belgidan oshmasin.'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{7,20}$/, "Telefon raqami noto'g'ri."),
  login: z.string().trim().min(1, 'Login kiriting.').max(64, 'Login 64 belgidan oshmasin.'),
  plan: z.enum(shopPlanValues).default('START'),
});

export type CreatePlatformShopInput = z.infer<typeof createPlatformShopSchema>;

export const updatePlatformShopSchema = createPlatformShopSchema
  .omit({ login: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Kamida bitta maydonni o'zgartiring.",
  });

export type UpdatePlatformShopInput = z.infer<typeof updatePlatformShopSchema>;

export const listPlatformShopsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(maxPlatformShopListLimit)
    .default(20),
  q: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value.length > 0 ? value : undefined))
    .optional(),
  status: z.enum(shopStatusFilterValues).optional(),
  plan: z.enum(shopPlanValues).optional(),
  subscriptionStatus: z.enum(subscriptionStatusValues).optional(),
  sort: z
    .enum(shopSortInputValues)
    .default('created_desc')
    .transform((value) => normalizeShopSort(value)),
});

export type ListPlatformShopsQuery = z.infer<typeof listPlatformShopsQuerySchema>;

export const listPlatformAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(maxPlatformAuditListLimit)
    .default(20),
  q: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value.length > 0 ? value : undefined))
    .optional(),
  action: z.enum(platformAuditActionValues).optional(),
  shopId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(platformAuditSortValues).default('newest'),
});

export type ListPlatformAuditQuery = z.infer<typeof listPlatformAuditQuerySchema>;

export const deletePlatformAuditLogsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'Kamida bitta log tanlang.').max(200),
});

export type DeletePlatformAuditLogsInput = z.infer<typeof deletePlatformAuditLogsSchema>;

export const updateShopSubscriptionSchema = z.object({
  subscriptionStatus: z.enum(subscriptionStatusValues),
  subscriptionStartAt: z.string().datetime().nullable().optional(),
  subscriptionEndAt: z.string().datetime().nullable().optional(),
  planCode: z.string().trim().min(1).max(64).optional(),
});

export type UpdateShopSubscriptionInput = z.infer<typeof updateShopSubscriptionSchema>;

export const servicePlanFeatureSchema = z
  .string()
  .trim()
  .min(1, 'Feature nomini kiriting.')
  .max(120, 'Feature 120 belgidan oshmasin.');

export const createServicePlanSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Tarif kodini kiriting.')
    .max(64, 'Tarif kodi 64 belgidan oshmasin.')
    .regex(/^[A-Z0-9_]+$/, "Tarif kodi faqat katta harf, raqam va '_' dan iborat bo'lsin."),
  name: z.string().trim().min(1, 'Tarif nomini kiriting.').max(80),
  description: z.string().trim().min(1, 'Tarif tavsifini kiriting.').max(300),
  maxBranches: z.coerce.number().int().min(1).max(1000),
  maxUsers: z.coerce.number().int().min(1).max(10000),
  features: z.array(servicePlanFeatureSchema).max(50).default([]),
  isActive: z.boolean().default(true),
});

export type CreateServicePlanInput = z.infer<typeof createServicePlanSchema>;

export const updateServicePlanSchema = createServicePlanSchema
  .omit({ code: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Kamida bitta maydonni o'zgartiring.",
  });

export type UpdateServicePlanInput = z.infer<typeof updateServicePlanSchema>;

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

function normalizeShopSort(value: (typeof shopSortInputValues)[number]) {
  if (value === 'newest') return 'created_desc';
  if (value === 'oldest') return 'created_asc';
  if (value === 'name_az') return 'name_asc';
  if (value === 'name_za') return 'name_desc';
  return value;
}
