import { NextResponse } from 'next/server';

import { getOrdersForSession } from '@/lib/data/orders';
import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getActiveTableSession } from '@/lib/data/table-session';

/**
 * Polled by the order-status screen every few seconds. This is a read-only
 * GET, not a Server Action, per the Next.js guidance to use a Route Handler
 * for non-mutation requests (see docs/decisiones.md, fase 2: "en vivo" via
 * polling rather than client-side Realtime, since anon never touches
 * Supabase directly).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const session = await getActiveTableSession(slug, restaurant.id);
  if (!session) {
    return NextResponse.json({ error: 'no_session' }, { status: 404 });
  }

  const orders = await getOrdersForSession(session.id);
  return NextResponse.json({ orders });
}
