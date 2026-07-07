import 'server-only';

import { cookies } from 'next/headers';

import { createServiceClient } from '@/lib/supabase/service';

export type TableSession = {
  id: string;
  restaurantId: string;
  sessionToken: string;
  tableId: string;
  tableNumber: number;
};

function cookieNameFor(slug: string) {
  return `omega_table_session_${slug}`;
}

/** Opens a fresh table_session for `qrToken`, or reuses the open one if there is one. */
export async function openOrReuseTableSession(
  restaurantId: string,
  qrToken: string,
): Promise<TableSession | null> {
  const supabase = createServiceClient();

  const { data: table } = await supabase
    .from('tables')
    .select('id, number')
    .eq('restaurant_id', restaurantId)
    .eq('qr_token', qrToken)
    .eq('is_active', true)
    .maybeSingle();

  if (!table) return null;

  const { data: existing } = await supabase
    .from('table_sessions')
    .select('id, restaurant_id, session_token')
    .eq('table_id', table.id)
    .eq('status', 'open')
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id,
      restaurantId: existing.restaurant_id,
      sessionToken: existing.session_token,
      tableId: table.id,
      tableNumber: table.number,
    };
  }

  const { data: created, error } = await supabase
    .from('table_sessions')
    .insert({ table_id: table.id, restaurant_id: restaurantId })
    .select('id, restaurant_id, session_token')
    .single();

  if (error || !created) return null;

  return {
    id: created.id,
    restaurantId: created.restaurant_id,
    sessionToken: created.session_token,
    tableId: table.id,
    tableNumber: table.number,
  };
}

export async function setTableSessionCookie(slug: string, sessionToken: string) {
  const cookieStore = await cookies();
  cookieStore.set(cookieNameFor(slug), sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: `/${slug}`,
    maxAge: 60 * 60 * 12, // 12h: cubre una visita larga; el cierre real lo maneja table_sessions.status.
  });
}

/**
 * Re-validates the cookie against the DB on every read (not just trusting its
 * presence): a session closed by the owner, or a cookie for another
 * restaurant's session, must stop working immediately.
 */
export const getActiveTableSession = async (
  slug: string,
  restaurantId: string,
): Promise<TableSession | null> => {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(cookieNameFor(slug))?.value;
  if (!sessionToken) return null;

  const supabase = createServiceClient();
  const { data } = await supabase
    .from('table_sessions')
    .select('id, restaurant_id, session_token, status, tables(id, number)')
    .eq('session_token', sessionToken)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'open')
    .maybeSingle();

  if (!data || !data.tables) return null;

  return {
    id: data.id,
    restaurantId: data.restaurant_id,
    sessionToken: data.session_token,
    tableId: data.tables.id,
    tableNumber: data.tables.number,
  };
};
