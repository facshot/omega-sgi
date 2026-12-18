import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getStaffAccess } from '@/lib/data/staff';
import { getActiveOrders } from '@/lib/data/kds';

import { KdsBoard } from './_components/kds-board';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  return {
    title: restaurant ? `${restaurant.name} — Cocina` : 'OmegaSGI Cocina',
    manifest: `/${slug}/cocina/manifest`,
    robots: { index: false, follow: false },
  };
}

export default async function KdsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const access = await getStaffAccess(restaurant.id);

  if (access.state === 'unauthenticated') {
    redirect(`/${slug}/login`);
  }

  if (access.state === 'forbidden') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold">Sin acceso</h1>
        <p className="max-w-sm text-neutral-500">
          Este usuario no tiene permiso de cocina/dueño en este local.
        </p>
        <a href={`/${slug}/login`} className="text-sm underline">
          Volver a intentar con otra cuenta
        </a>
      </main>
    );
  }

  const initialOrders = await getActiveOrders(restaurant.id);

  return (
    <KdsBoard
      slug={slug}
      restaurantId={restaurant.id}
      staffDisplayName={access.staff.displayName}
      initialOrders={initialOrders}
    />
  );
}
