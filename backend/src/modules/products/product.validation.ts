import { z } from 'zod';

// Accepts a real number, or a string like "7,250", "₹ 7250.00", "9200" etc.
// Rejects empty/blank values so a missing price isn't silently treated as 0.
const priceField = z.preprocess((val) => {
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.\-]/g, '');
    return cleaned === '' ? undefined : Number(cleaned);
  }
  return val;
}, z.number({ required_error: 'Price is required', invalid_type_error: 'Price must be a number' }).nonnegative('Price must be 0 or greater'));

const imageField = z.string().url('Image must be a valid URL').max(500).optional().or(z.literal(''));

// API payloads reference a category by its id (chosen from a dropdown).
export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(160),
  categoryId: z.string().min(1, 'Category is required'),
  price: priceField,
  image: imageField,
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  categoryId: z.string().min(1).optional(),
  price: priceField.optional(),
  image: imageField,
});

// Bulk CSV rows reference a category by NAME (what users type in a spreadsheet);
// the bulk service resolves the name to a categoryId.
export const bulkProductRowSchema = z.object({
  name: z.string().min(1, 'Name is required').max(160),
  category: z.string().min(1, 'Category is required').max(80),
  price: priceField,
  image: imageField,
});

// Query params for the product list (server-side pagination/sort/search/filter).
export const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(10),
  search: z.string().trim().optional().default(''),
  categoryId: z.string().trim().optional().default(''),
  sort: z.enum(['price', 'name', 'createdAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type BulkProductRow = z.infer<typeof bulkProductRowSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
