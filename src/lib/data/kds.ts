import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type KdsOrderStatus = 'pending' | 'preparing' | 'ready';

export type KdsOrder = {
  id: string;
  status: KdsOrderStatus;
  customerNote: string | null;
  createdAt: string;
  tableNumber: number;
  items: {
    id: string;
    name: string;
    quantity: number;
    note: string | null;
  }[];
};

const ACTIVE_STATUSES: KdsOrderStatus[] = ['pending', 'preparing', 'ready'];

/**
 * Full reconstruction from the DB, used both for the initial page load and
 * for every Realtime reconnect (fase 3 requiere que el KDS nunca confie
 * solo en eventos parciales — ver docs/decisiones.md).
 */
export async function getActiveOrders(restaurantId: string): Promise<KdsOrder[]> {
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from('orders')
    .select('id, status, customer_note, created_at, table_sessions(tables(number))')
    .eq('restaurant_id', restaurantId)
    .in('status', ACTIVE_STATUSES)
    .order('created_at', { ascending: true });

  if (!orders || orders.length === 0) return [];

  const { data: items } = await supabase
    .from('order_items')
    .select('id, order_id, item_name_snapshot, quantity, note')
    .in(
      'order_id',
      orders.map((order) => order.id),
    );

  return orders.map((order) => ({
    id: order.id,
    status: order.status as KdsOrderStatus,
    customerNote: order.customer_note,
    createdAt: order.created_at,
    tableNumber: order.table_sessions?.tables?.number ?? 0,
    items: (items ?? [])
      .filter((item) => item.order_id === order.id)
      .map((item) => ({
        id: item.id,
        name: item.item_name_snapshot,
        quantity: item.quantity,
        note: item.note,
      })),
  }));
}
