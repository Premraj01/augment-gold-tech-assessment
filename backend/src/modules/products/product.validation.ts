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

// API payloads reference a category by its id (chosen from a dropdown).
export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(160),
  categoryId: z.string().min(1, 'Category is required'),
  price: priceField,
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  categoryId: z.string().min(1).optional(),
  price: priceField.optional(),
});

// Bulk CSV rows reference a category by NAME (what users type in a spreadsheet);
// the bulk service resolves the name to a categoryId.
export const bulkProductRowSchema = z.object({
  name: z.string().min(1, 'Name is required').max(160),
  category: z.string().min(1, 'Category is required').max(80),
  price: priceField,
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type BulkProductRow = z.infer<typeof bulkProductRowSchema>;
