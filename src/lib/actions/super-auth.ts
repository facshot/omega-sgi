'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import { staffLoginSchema } from '@/lib/validations/auth';

export type SuperAdminLoginState = { error: string } | null;

export async function superAdminLoginAction(input: unknown): Promise<SuperAdminLoginState> {
  const parsed = staffLoginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Ingresá un email y una contraseña válidos.' };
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
    .select('role')
    .eq('id', user!.id)
    .maybeSingle();

  if (profile?.role !== 'super_admin') {
    await supabase.auth.signOut();
    return { error: 'Este usuario no tiene acceso al panel super admin.' };
  }

  redirect('/super');
}

export async function superAdminLogoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/super/login');
}
