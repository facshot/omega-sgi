import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled';

export type OrderWithItems = {
  id: string;
  status: OrderStatus;
  customerNote: string | null;
  createdAt: string;
  items: {
    id: string;
    name: string;
    priceSnapshot: number;
    quantity: number;
    note: string | null;
  }[];
};

export async function getOrdersForSession(tableSessionId: string): Promise<OrderWithItems[]> {
  const supabase = createServiceClient();

  const { data: orders } = await supabase
    .from('orders')
    .select('id, status, customer_note, created_at')
    .eq('table_session_id', tableSessionId)
    .order('created_at', { ascending: false });

  if (!orders || orders.length === 0) return [];

  const { data: items } = await supabase
    .from('order_items')
    .select('id, order_id, item_name_snapshot, price_snapshot, quantity, note')
    .in(
      'order_id',
      orders.map((order) => order.id),
    );

  return orders.map((order) => ({
    id: order.id,
    status: order.status as OrderStatus,
    customerNote: order.customer_note,
    createdAt: order.created_at,
    items: (items ?? [])
      .filter((item) => item.order_id === order.id)
      .map((item) => ({
        id: item.id,
        name: item.item_name_snapshot,
        priceSnapshot: item.price_snapshot,
        quantity: item.quantity,
        note: item.note,
      })),
  }));
}

export async function createOrder(
  sessionToken: string,
  items: { menuItemId: string; quantity: number; note?: string }[],
  customerNote?: string,
): Promise<{ orderId: string } | { error: string }> {
  const supabase = createServiceClient();

  const { data, error } = await supabase.rpc('create_order', {
    p_session_token: sessionToken,
    p_items: items.map((item) => ({
      menu_item_id: item.menuItemId,
      quantity: item.quantity,
      note: item.note ?? null,
    })),
    p_customer_note: customerNote,
  });

  if (error || !data) {
    return { error: error?.message ?? 'No se pudo crear el pedido' };
  }

  return { orderId: data };
}
