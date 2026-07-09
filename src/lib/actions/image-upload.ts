import 'server-only';

import sharp from 'sharp';

import type { createClient } from '@/lib/supabase/server';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8MiB antes de comprimir
const BUCKET = 'restaurant-assets';

type ResizeOptions = { width: number; height: number; fit: 'inside' | 'cover' };

/**
 * Pipeline compartido por fotos de producto y de marca: valida, resizea/
 * comprime con sharp a webp, y sube al bucket público restaurant-assets con
 * un nombre único por upload (ver decisiones.md fase 4 — el blob anterior
 * queda huérfano, aceptable para MVP). Usa el cliente que le pasan (siempre
 * el autenticado del owner, nunca service role) para que las policies de
 * storage.objects hagan el chequeo real de tenant.
 */
export async function uploadRestaurantImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  restaurantId: string,
  folder: 'branding' | 'menu',
  fileBaseName: string,
  file: File,
  resize: ResizeOptions,
): Promise<{ url: string } | { error: string }> {
  if (!file.type.startsWith('image/')) {
    return { error: 'El archivo tiene que ser una imagen.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { error: 'La imagen es demasiado grande (máximo 8MB).' };
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let processed: Buffer;
  try {
    processed = await sharp(buffer)
      .resize(resize.width, resize.height, { fit: resize.fit })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return { error: 'No se pudo procesar la imagen. Probá con otro archivo.' };
  }

  const path = `${restaurantId}/${folder}/${fileBaseName}-${Date.now()}.webp`;

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, processed, {
    contentType: 'image/webp',
    upsert: false,
  });

  if (uploadError) {
    return { error: 'No se pudo subir la imagen.' };
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl };
}
