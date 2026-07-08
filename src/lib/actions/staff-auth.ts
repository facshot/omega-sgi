'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { staffLoginSchema } from '@/lib/validations/auth';

export type StaffLoginState = { error: string } | null;

export async function staffLoginAction(slug: string, input: unknown): Promise<StaffLoginState> {
  const parsed = staffLoginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Ingresá un email y una contraseña válidos.' };
  }

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) {
    return { error: 'Local no encontrado.' };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
  if (signInError) {
    return { error: 'Email o contraseña incorrectos.' };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, restaurant_id')
    .eq('id', user!.id)
    .maybeSingle();

  const hasAccess =
    !!profile &&
    profile.restaurant_id === restaurant.id &&
    (profile.role === 'kitchen' || profile.role === 'owner');

  if (!hasAccess) {
    await supabase.auth.signOut();
    return { error: 'Este usuario no tiene acceso al panel de este local.' };
  }

  redirect(`/${slug}/cocina`);
}

export async function staffLogoutAction(slug: string): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${slug}/login`);
}
