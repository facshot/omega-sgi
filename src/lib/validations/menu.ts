import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  sortOrder: z.number().int().min(0).max(9999),
});

export const menuItemSchema = z.object({
  categoryId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(280).optional(),
  price: z.number().int().min(0).max(100_000_00),
  sortOrder: z.number().int().min(0).max(9999),
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type MenuItemInput = z.infer<typeof menuItemSchema>;
