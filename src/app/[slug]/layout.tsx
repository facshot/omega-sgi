import { notFound } from 'next/navigation';

import { getRestaurantAccess, getRestaurantBySlug } from '@/lib/data/restaurant';

/**
 * Tenant gate shared by every route under /{slug} (carta, QR entry, estado
 * del pedido, y mas adelante cocina/admin). Not-found and suspended are
 * resolved here since they apply the same way to all of them; el modo
 * solo-lectura por trial vencido es decision de la carta (page.tsx), no de
 * rutas de staff — ver docs/decisiones.md.
 */
export default async function RestaurantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  const access = getRestaurantAccess(restaurant);

  if (access.state === 'not_found') {
    notFound();
  }

  if (access.state === 'suspended') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold">Este servicio está temporalmente pausado</h1>
        <p className="max-w-sm text-neutral-500">Contactá a soporte para más información.</p>
      </main>
    );
  }

  return children;
}
