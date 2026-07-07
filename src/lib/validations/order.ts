import { z } from 'zod';

export const cartItemSchema = z.object({
  menuItemId: z.uuid(),
  quantity: z.number().int().min(1).max(20),
  note: z.string().trim().max(140).optional(),
});

export const createOrderSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(40),
  customerNote: z.string().trim().max(280).optional(),
});

export type CartItemInput = z.infer<typeof cartItemSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
