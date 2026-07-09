'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { accentColorSchema } from '@/lib/validations/branding';
import { uploadRestaurantImage } from '@/lib/actions/image-upload';

export type BrandingActionState = { error: string } | null;

export async function updateAccentColorAction(
  slug: string,
  restaurantId: string,
  input: unknown,
): Promise<BrandingActionState> {
  const parsed = accentColorSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Color inválido.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('restaurants')
    .update({ accent_color: parsed.data.accentColor })
    .eq('id', restaurantId);

  if (error) return { error: 'No se pudo actualizar el color.' };
  revalidatePath(`/${slug}/admin/marca`);
  revalidatePath(`/${slug}`);
  return null;
}

export async function uploadBrandingImageAction(
  slug: string,
  restaurantId: string,
  kind: 'logo' | 'cover',
  file: File,
): Promise<BrandingActionState> {
  const supabase = await createClient();

  const resize =
    kind === 'logo'
      ? ({ width: 512, height: 512, fit: 'inside' } as const)
      : ({ width: 1600, height: 900, fit: 'cover' } as const);

  const result = await uploadRestaurantImage(supabase, restaurantId, 'branding', kind, file, resize);
  if ('error' in result) return result;

  const update = kind === 'logo' ? { logo_url: result.url } : { cover_url: result.url };
  const { error } = await supabase.from('restaurants').update(update).eq('id', restaurantId);

  if (error) return { error: 'No se pudo guardar la imagen.' };
  revalidatePath(`/${slug}/admin/marca`);
  revalidatePath(`/${slug}`);
  return null;
}
