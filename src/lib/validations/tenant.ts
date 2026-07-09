import { z } from 'zod';

export const createTenantSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones, ej. la-esquina'),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional().or(z.literal('')),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Tiene que ser un color hex, ej. #D85A30'),
  plan: z.enum(['base', 'full']),
  trialDays: z.number().int().min(0).max(90),
  ownerEmail: z.email(),
  ownerDisplayName: z.string().min(2).max(120),
  tableCount: z.number().int().min(1).max(100),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;

export const extendTrialSchema = z.object({
  days: z.number().int().min(1).max(90),
});
