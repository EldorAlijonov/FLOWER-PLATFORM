import { z } from 'zod';

const productStatusValues = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
const productUnitValues = ['PIECE', 'BOUQUET', 'BOX', 'PACK'] as const;
const idSchema = z.string().uuid();
const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value ? value : undefined))
  .optional();
const decimalMoneySchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replace(/\s/g, '').trim())
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Pul qiymatini to'g'ri kiriting.");

export const productCategoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Kategoriya nomini kiriting.').max(120),
  description: optionalTextSchema,
});

export const productCategoryUpdateSchema = productCategoryCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(1, 'Mahsulot nomini kiriting.').max(160),
  description: optionalTextSchema,
  categoryId: idSchema,
  sku: optionalTextSchema,
  barcode: optionalTextSchema,
  salePrice: decimalMoneySchema,
  costPrice: decimalMoneySchema,
  unit: z.enum(productUnitValues),
  status: z.enum(productStatusValues).default('ACTIVE'),
  imageUrl: optionalTextSchema,
  lowStockThreshold: z.coerce
    .number()
    .int()
    .min(0, 'Kam qoldi chegarasi 0 dan kichik bolmasin.')
    .optional()
    .nullable(),
  trackStock: z.boolean().optional(),
  showInTelegramShop: z.boolean().optional(),
});

export const productUpdateSchema = productCreateSchema.partial();

export const productListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  categoryId: idSchema.optional(),
  status: z.enum(productStatusValues).optional().default('ACTIVE'),
  sortBy: z.enum(['name', 'salePrice', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const listProductCategoriesQuerySchema = z.object({
  includeArchived: z.coerce.boolean().optional().default(false),
});

export type ListProductCategoriesQuery = z.infer<typeof listProductCategoriesQuerySchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ProductCategoryCreateInput = z.infer<typeof productCategoryCreateSchema>;
export type ProductCategoryUpdateInput = z.infer<typeof productCategoryUpdateSchema>;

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
