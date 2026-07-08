import { z } from 'zod';

export const staffLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type StaffLoginInput = z.infer<typeof staffLoginSchema>;
