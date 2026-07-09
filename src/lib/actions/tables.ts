'use server';

import { randomBytes } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { tableSchema } from '@/lib/validations/tables';

export type TableActionState = { error: string } | null;

export async function createTableAction(
  slug: string,
  restaurantId: string,
  input: unknown,
): Promise<TableActionState> {
  const parsed = tableSchema.safeParse(input);
  if (!parsed.success) return { error: 'Número de mesa inválido.' };

  const supabase = await createClient();
  const { error } = await supabase.from('tables').insert({
    restaurant_id: restaurantId,
    number: parsed.data.number,
  });

  if (error) {
    if (error.code === '23505') return { error: 'Ya existe una mesa con ese número.' };
    return { error: 'No se pudo crear la mesa.' };
  }
  revalidatePath(`/${slug}/admin/mesas`);
  return null;
}

export async function toggleTableActiveAction(
  slug: string,
  tableId: string,
  isActive: boolean,
): Promise<TableActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from('tables').update({ is_active: isActive }).eq('id', tableId);

  if (error) return { error: 'No se pudo actualizar la mesa.' };
  revalidatePath(`/${slug}/admin/mesas`);
  return null;
}

export async function regenerateQrTokenAction(slug: string, tableId: string): Promise<TableActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('tables')
    .update({ qr_token: randomBytes(16).toString('hex') })
    .eq('id', tableId);

  if (error) return { error: 'No se pudo rotar el código QR.' };
  revalidatePath(`/${slug}/admin/mesas`);
  return null;
}

/**
 * FK table_sessions -> orders es "on delete restrict": si la mesa tiene
 * pedidos históricos, Postgres rechaza el delete solo (ver decisiones.md
 * fase 4). Se traduce ese error a un mensaje claro en vez de dejar pasar el
 * error crudo de Postgres.
 */
export async function deleteTableAction(slug: string, tableId: string): Promise<TableActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from('tables').delete().eq('id', tableId);

  if (error) {
    if (error.code === '23503') {
      return {
        error: 'No se puede eliminar una mesa con pedidos registrados. Desactivala en su lugar.',
      };
    }
    return { error: 'No se pudo eliminar la mesa.' };
  }
  revalidatePath(`/${slug}/admin/mesas`);
  return null;
}

/** Cierra la sesión de mesa: invalida su session_token, no el qr_token físico de la mesa. */
export async function closeTableSessionAction(
  slug: string,
  sessionId: string,
): Promise<TableActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('table_sessions')
    .update({ status: 'closed', closed_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) return { error: 'No se pudo cerrar la mesa.' };
  revalidatePath(`/${slug}/admin/mesas`);
  return null;
}
