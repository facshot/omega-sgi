import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type OrderHistoryStatus = 'pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled';

export type OrderHistoryRow = {
  id: string;
  status: OrderHistoryStatus;
  createdAt: string;
  tableNumber: number;
  itemCount: number;
  total: number;
};

export type OrderHistoryFilters = {
  status?: OrderHistoryStatus;
  from?: string;
  to?: string;
  page: number;
};

const PAGE_SIZE = 20;

export async function getOrderHistory(
  restaurantId: string,
  filters: OrderHistoryFilters,
): Promise<{ orders: OrderHistoryRow[]; totalCount: number; pageSize: number }> {
  const supabase = await createClient();

  let query = supabase
    .from('orders')
    .select('id, status, created_at, table_sessions(tables(number))', { count: 'exact' })
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.from) query = query.gte('created_at', filters.from);
  if (filters.to) query = query.lte('created_at', filters.to);

  const from = filters.page * PAGE_SIZE;
  query = query.range(from, from + PAGE_SIZE - 1);

  const { data: orders, count } = await query;
  if (!orders || orders.length === 0) return { orders: [], totalCount: count ?? 0, pageSize: PAGE_SIZE };

  const { data: items } = await supabase
    .from('order_items')
    .select('order_id, price_snapshot, quantity')
    .in(
      'order_id',
      orders.map((order) => order.id),
    );

  return {
    orders: orders.map((order) => {
      const orderItems = (items ?? []).filter((item) => item.order_id === order.id);
      return {
        id: order.id,
        status: order.status as OrderHistoryStatus,
        createdAt: order.created_at,
        tableNumber: order.table_sessions?.tables?.number ?? 0,
        itemCount: orderItems.reduce((sum, item) => sum + item.quantity, 0),
        total: orderItems.reduce((sum, item) => sum + item.price_snapshot * item.quantity, 0),
      };
    }),
    totalCount: count ?? 0,
    pageSize: PAGE_SIZE,
  };
}
