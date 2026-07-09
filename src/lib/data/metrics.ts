import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type OwnerMetricsRange = 'today' | 'week';

export type OwnerMetrics = {
  revenue: number;
  orderCount: number;
  avgTicket: number;
  topProducts: { name: string; quantity: number }[];
};

function sinceFor(range: OwnerMetricsRange): string {
  const now = new Date();
  if (range === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  }
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  return weekAgo.toISOString();
}

/** Agregación real vive en la RPC get_owner_metrics (fase 4, valida tenant adentro). */
export async function getOwnerMetrics(
  restaurantId: string,
  range: OwnerMetricsRange,
): Promise<OwnerMetrics> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('get_owner_metrics', {
    p_restaurant_id: restaurantId,
    p_since: sinceFor(range),
  });

  if (error || !data) {
    return { revenue: 0, orderCount: 0, avgTicket: 0, topProducts: [] };
  }

  const result = data as {
    revenue: number;
    orderCount: number;
    avgTicket: number;
    topProducts: { name: string; quantity: number }[];
  };

  return {
    revenue: result.revenue,
    orderCount: result.orderCount,
    avgTicket: result.avgTicket,
    topProducts: result.topProducts,
  };
}
