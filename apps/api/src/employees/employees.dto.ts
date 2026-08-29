import { z } from 'zod';

const roleValues = ['OWNER', 'MANAGER', 'STAFF'] as const;
const statusValues = ['ACTIVE', 'DISABLED'] as const;

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(1, 'Ismni kiriting.').max(120),
  login: z
    .string()
    .trim()
    .min(3, 'Login kamida 3 belgi bolsin.')
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "Login faqat harf, raqam, nuqta, tire va '_' dan iborat bolsin."),
  role: z.enum(roleValues).default('STAFF'),
});

export const updateEmployeeSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  role: z.enum(roleValues).optional(),
  status: z.enum(statusValues).optional(),
});

export const listEmployeesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(statusValues).optional(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;

export function zodFieldErrors(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    if (messages?.[0]) errors[field] = messages[0];
  }
  return errors;
}
