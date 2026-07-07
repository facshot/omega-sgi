import { redirect } from 'next/navigation';

import { getOrdersForSession } from '@/lib/data/orders';
import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getActiveTableSession } from '@/lib/data/table-session';

import { OrderStatusList } from './_components/order-status';

export default async function OrderStatusPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const restaurant = (await getRestaurantBySlug(slug))!;
  const session = await getActiveTableSession(slug, restaurant.id);

  if (!session) {
    redirect(`/${slug}`);
  }

  const orders = await getOrdersForSession(session.id);

  if (orders.length === 0) {
    redirect(`/${slug}`);
  }

  return (
    <div
      className="flex min-h-screen flex-col gap-4 px-4 py-6"
      style={{ ['--tenant-accent' as string]: restaurant.accentColor }}
    >
      <header>
        <h1 className="text-lg font-semibold">{restaurant.name}</h1>
        <p className="text-sm text-neutral-500">Mesa {session.tableNumber} · Tu pedido</p>
      </header>

      <OrderStatusList slug={slug} initialOrders={orders} />

      <a href={`/${slug}`} className="mt-2 text-center text-sm font-medium text-neutral-500">
        ← Volver a la carta
      </a>
    </div>
  );
}
