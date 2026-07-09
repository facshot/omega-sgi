import { z } from 'zod';

export const accentColorSchema = z.object({
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Tiene que ser un color hex, ej. #D85A30'),
});

export type AccentColorInput = z.infer<typeof accentColorSchema>;
