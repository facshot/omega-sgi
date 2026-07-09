import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type StaffRole = 'kitchen' | 'owner';

export type StaffSession = {
  userId: string;
  role: StaffRole;
  restaurantId: string;
  displayName: string;
};

export type StaffAccess =
  { state: 'ok'; staff: StaffSession } | { state: 'unauthenticated' } | { state: 'forbidden' };

/**
 * Uses the cookie-based (RLS-respecting) client, not the service role: staff
 * have their own Supabase JWT, so every KDS read/write goes through RLS
 * exactly like a request from the Supabase dashboard would (see fase 2
 * decisiones.md). Only kitchen/owner of THIS restaurant get 'ok' — a
 * super_admin browsing `/{slug}/cocina` is deliberately out of scope (the
 * brief scopes KDS auth to "rol kitchen u owner del tenant" specifically).
 */
export async function getStaffAccess(restaurantId: string): Promise<StaffAccess> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { state: 'unauthenticated' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, restaurant_id, display_name')
    .eq('id', user.id)
    .maybeSingle();

  if (
    !profile ||
    profile.restaurant_id !== restaurantId ||
    (profile.role !== 'kitchen' && profile.role !== 'owner')
  ) {
    return { state: 'forbidden' };
  }

  return {
    state: 'ok',
    staff: {
      userId: user.id,
      role: profile.role,
      restaurantId: profile.restaurant_id,
      displayName: profile.display_name,
    },
  };
}

/**
 * Same idea as getStaffAccess, but /{slug}/admin is owner-only (el brief lo
 * especifica así, a diferencia de /{slug}/cocina que acepta kitchen u owner).
 */
export async function getOwnerAccess(restaurantId: string): Promise<StaffAccess> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { state: 'unauthenticated' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, restaurant_id, display_name')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.restaurant_id !== restaurantId || profile.role !== 'owner') {
    return { state: 'forbidden' };
  }

  return {
    state: 'ok',
    staff: {
      userId: user.id,
      role: profile.role,
      restaurantId: profile.restaurant_id,
      displayName: profile.display_name,
    },
  };
}

export type SuperAdminSession = { userId: string; displayName: string };

export type SuperAdminAccess =
  | { state: 'ok'; admin: SuperAdminSession }
  | { state: 'unauthenticated' }
  | { state: 'forbidden' };

/**
 * A diferencia de getStaffAccess/getOwnerAccess, no recibe restaurantId: el
 * super_admin no pertenece a ningún tenant (profiles.restaurant_id es null
 * para su fila, ver seed).
 */
export async function getSuperAdminAccess(): Promise<SuperAdminAccess> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { state: 'unauthenticated' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, display_name')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.role !== 'super_admin') {
    return { state: 'forbidden' };
  }

  return { state: 'ok', admin: { userId: user.id, displayName: profile.display_name } };
}
