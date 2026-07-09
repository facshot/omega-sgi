import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type AdminTable = {
  id: string;
  number: number;
  qrToken: string;
  isActive: boolean;
  openSessionId: string | null;
};

export async function getTablesForOwner(restaurantId: string): Promise<AdminTable[]> {
  const supabase = await createClient();

  const { data: tables } = await supabase
    .from('tables')
    .select('id, number, qr_token, is_active')
    .eq('restaurant_id', restaurantId)
    .order('number');

  if (!tables || tables.length === 0) return [];

  const { data: openSessions } = await supabase
    .from('table_sessions')
    .select('id, table_id')
    .eq('restaurant_id', restaurantId)
    .eq('status', 'open');

  return tables.map((table) => ({
    id: table.id,
    number: table.number,
    qrToken: table.qr_token,
    isActive: table.is_active,
    openSessionId: openSessions?.find((session) => session.table_id === table.id)?.id ?? null,
  }));
}
