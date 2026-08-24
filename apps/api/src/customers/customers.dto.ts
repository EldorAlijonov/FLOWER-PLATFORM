import { z } from 'zod';

const customerStatusValues = ['ACTIVE', 'ARCHIVED'] as const;

export function normalizeUzPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  const normalized = digits.length === 9 ? `998${digits}` : digits;
  return normalized.startsWith('998') && normalized.length === 12 ? `+${normalized}` : '';
}

const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .optional();

const uzPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Telefon raqamni kiriting.')
  .transform(normalizeUzPhone)
  .refine((value) => /^\+998\d{9}$/.test(value), "Telefon raqamni to'g'ri kiriting.");

const optionalUzPhoneSchema = z
  .string()
  .trim()
  .transform((value) => (value ? normalizeUzPhone(value) : undefined))
  .refine((value) => value === undefined || /^\+998\d{9}$/.test(value), "Telefon raqamni to'g'ri kiriting.")
  .optional();

const birthdaySchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Tug'ilgan kunni to'g'ri kiriting.")
  .refine((value) => !value || new Date(value) <= new Date(), "Tug'ilgan kun kelajakda bo'lmasin.")
  .optional();

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, 'Ismni kiriting.').max(160),
  phone: uzPhoneSchema,
  secondaryPhone: optionalUzPhoneSchema,
  address: optionalTextSchema,
  note: optionalTextSchema,
  birthday: birthdaySchema,
});

export const customerUpdateSchema = customerCreateSchema.partial();

export const customerListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(customerStatusValues).optional().default('ACTIVE'),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;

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
