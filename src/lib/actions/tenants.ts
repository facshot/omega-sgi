'use server';

import { randomBytes } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { createTenantSchema, extendTrialSchema } from '@/lib/validations/tenant';

export type CreateTenantState =
  | { error: string }
  | { success: true; slug: string; ownerEmail: string; ownerPassword: string }
  | null;

/**
 * El alta de un tenant toca dos sistemas sin transacción compartida: el
 * usuario de auth.users (Admin API, solo con service role) y las filas de
 * dominio (RPC create_tenant, ver migración de fase 5). Se crea el usuario
 * primero; si la RPC de dominio falla después (slug duplicado, etc.), se
 * borra el usuario recién creado para no dejar un auth.users huérfano sin
 * profile — es un rollback manual, no una transacción real, pero acota la
 * ventana de fallo a un solo caso (RPC) en vez de dos.
 */
export async function createTenantAction(input: unknown): Promise<CreateTenantState> {
  const parsed = createTenantSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Revisá los datos del formulario: hay campos inválidos.' };
  }
  const data = parsed.data;

  const service = createServiceClient();
  const ownerPassword = randomBytes(9).toString('base64url');

  const { data: created, error: createUserError } = await service.auth.admin.createUser({
    email: data.ownerEmail,
    password: ownerPassword,
    email_confirm: true,
  });

  if (createUserError || !created.user) {
    if (createUserError?.code === 'email_exists') {
      return { error: 'Ya existe un usuario con ese email.' };
    }
    return { error: 'No se pudo crear el usuario del dueño.' };
  }

  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc('create_tenant', {
    p_slug: data.slug,
    p_name: data.name,
    p_description: data.description ?? '',
    p_accent_color: data.accentColor,
    p_plan: data.plan,
    p_trial_days: data.trialDays,
    p_owner_user_id: created.user.id,
    p_owner_display_name: data.ownerDisplayName,
    p_table_count: data.tableCount,
  });

  if (rpcError) {
    await service.auth.admin.deleteUser(created.user.id);
    if (rpcError.code === '23505') {
      return { error: 'Ese slug ya está en uso por otro restaurante.' };
    }
    return { error: 'No se pudo crear el restaurante.' };
  }

  revalidatePath('/super');
  return { success: true, slug: data.slug, ownerEmail: data.ownerEmail, ownerPassword };
}

export type TenantActionState = { error: string } | null;

export async function suspendTenantAction(restaurantId: string): Promise<TenantActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('restaurants')
    .update({ status: 'suspended' })
    .eq('id', restaurantId);

  if (error) return { error: 'No se pudo suspender el restaurante.' };
  revalidatePath('/super');
  return null;
}

/**
 * Reactivar vuelve a 'active' directo (no a 'trial'): si un tenant suspendido
 * se reactiva es porque volvió a pagar/regularizar, no porque empiece un
 * trial nuevo — extender el trial es una acción separada.
 */
export async function reactivateTenantAction(restaurantId: string): Promise<TenantActionState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('restaurants')
    .update({ status: 'active' })
    .eq('id', restaurantId);

  if (error) return { error: 'No se pudo reactivar el restaurante.' };
  revalidatePath('/super');
  return null;
}

export async function extendTrialAction(restaurantId: string, input: unknown): Promise<TenantActionState> {
  const parsed = extendTrialSchema.safeParse(input);
  if (!parsed.success) return { error: 'Cantidad de días inválida.' };

  const supabase = await createClient();
  const { data: restaurant } = await supabase
    .from('restaurants')
    .select('trial_ends_at')
    .eq('id', restaurantId)
    .maybeSingle();

  const base =
    restaurant?.trial_ends_at && new Date(restaurant.trial_ends_at) > new Date()
      ? new Date(restaurant.trial_ends_at)
      : new Date();
  base.setDate(base.getDate() + parsed.data.days);

  const { error } = await supabase
    .from('restaurants')
    .update({ status: 'trial', trial_ends_at: base.toISOString() })
    .eq('id', restaurantId);

  if (error) return { error: 'No se pudo extender el trial.' };
  revalidatePath('/super');
  return null;
}
