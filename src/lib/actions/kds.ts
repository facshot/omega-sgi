'use server';

import { createClient } from '@/lib/supabase/server';

export type AdvanceOrderStatusState = { error: string } | null;

const NEXT_STATUS = {
  pending: 'preparing',
  preparing: 'ready',
  ready: 'delivered',
} as const;

/**
 * Both "advance" and "cancel" go through the same RPC (see
 * supabase/migrations/20260707160000_kds_realtime_and_status_rpc.sql): it is
 * the only path that leaves the correct actor (kitchen/owner) in
 * order_events instead of the 'system' default a plain UPDATE would get.
 */
export async function advanceOrderStatusAction(
  orderId: string,
  currentStatus: keyof typeof NEXT_STATUS,
): Promise<AdvanceOrderStatusState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('advance_order_status', {
    p_order_id: orderId,
    p_new_status: NEXT_STATUS[currentStatus],
  });

  if (error) return { error: error.message };
  return null;
}

export async function cancelOrderAction(orderId: string): Promise<AdvanceOrderStatusState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('advance_order_status', {
    p_order_id: orderId,
    p_new_status: 'cancelled',
  });

  if (error) return { error: error.message };
  return null;
}
