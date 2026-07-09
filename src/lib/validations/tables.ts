import { z } from 'zod';

export const tableSchema = z.object({
  number: z.number().int().min(1).max(9999),
});

export type TableInput = z.infer<typeof tableSchema>;
