import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(80),
  description: z.string().max(255).optional().or(z.literal('')),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(255).optional().or(z.literal('')),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
