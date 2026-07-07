'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getRestaurantAccess, getRestaurantBySlug } from '@/lib/data/restaurant';
import { createOrder } from '@/lib/data/orders';
import { getActiveTableSession } from '@/lib/data/table-session';
import { checkRateLimit } from '@/lib/rate-limit';
import { createOrderSchema } from '@/lib/validations/order';

export type CreateOrderState = { error: string } | null;

async function clientIp() {
  const headerList = await headers();
  return headerList.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function createOrderAction(slug: string, input: unknown): Promise<CreateOrderState> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'El pedido tiene datos invalidos.' };
  }

  const restaurant = await getRestaurantBySlug(slug);
  const access = getRestaurantAccess(restaurant);
  if (!restaurant || access.state !== 'ok' || access.readonly) {
    return { error: 'Este local no esta aceptando pedidos en este momento.' };
  }

  const session = await getActiveTableSession(slug, restaurant.id);
  if (!session) {
    return { error: 'Tu sesion de mesa expiro. Volve a escanear el QR de la mesa.' };
  }

  const ip = await clientIp();
  if (!checkRateLimit(`session:${session.sessionToken}`, 3, 30_000)) {
    return {
      error: 'Ya enviaste un pedido hace un instante. Esperá unos segundos y volvé a intentar.',
    };
  }
  if (!checkRateLimit(`ip:${ip}`, 20, 5 * 60_000)) {
    return { error: 'Demasiados pedidos desde esta conexion. Intenta de nuevo en unos minutos.' };
  }

  const result = await createOrder(
    session.sessionToken,
    parsed.data.items,
    parsed.data.customerNote,
  );

  if ('error' in result) {
    return { error: result.error };
  }

  redirect(`/${slug}/pedido`);
}
