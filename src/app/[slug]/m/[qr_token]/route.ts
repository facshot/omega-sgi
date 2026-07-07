import { redirect } from 'next/navigation';

import { getRestaurantAccess, getRestaurantBySlug } from '@/lib/data/restaurant';
import { openOrReuseTableSession, setTableSessionCookie } from '@/lib/data/table-session';

/**
 * Entrada por QR de mesa. Route Handler (no page) porque necesita setear una
 * cookie httpOnly antes de redirigir, y Next.js no permite mutar cookies
 * durante el render de una page (ver docs/decisiones.md).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; qr_token: string }> },
) {
  const { slug, qr_token: qrToken } = await params;

  const restaurant = await getRestaurantBySlug(slug);
  const access = getRestaurantAccess(restaurant);
  if (!restaurant || access.state !== 'ok') {
    redirect(`/${slug}`);
  }

  const session = await openOrReuseTableSession(restaurant.id, qrToken);
  if (!session) {
    // QR invalido o mesa deshabilitada: mandamos igual a la carta de solo lectura
    // en vez de un error feo, ya que puede compartirse igual que el link publico.
    redirect(`/${slug}`);
  }

  await setTableSessionCookie(slug, session.sessionToken);
  redirect(`/${slug}`);
}
