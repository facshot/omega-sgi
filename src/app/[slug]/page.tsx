import type { Metadata } from 'next';

import { getMenuForRestaurant } from '@/lib/data/menu';
import { getRestaurantAccess, getRestaurantBySlug } from '@/lib/data/restaurant';
import { getActiveTableSession } from '@/lib/data/table-session';

import { CartBar } from './_components/cart-bar';
import { CartProvider } from './_components/cart-context';
import { CategoryNav } from './_components/category-nav';
import { ProductCard } from './_components/product-card';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return { title: 'OmegaSGI' };

  const title = `${restaurant.name} — Carta`;
  const description = restaurant.description ?? `Pedí online en ${restaurant.name} escaneando el QR de tu mesa.`;
  const image = restaurant.coverUrl ?? '/og-default.png';

  return {
    title,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // El layout de [slug] ya filtró not_found/suspended: acá el restaurant existe y no está suspendido.
  const restaurant = (await getRestaurantBySlug(slug))!;
  const access = getRestaurantAccess(restaurant);
  const readonly = access.state === 'ok' && access.readonly;

  const [categories, session] = await Promise.all([
    getMenuForRestaurant(restaurant.id),
    getActiveTableSession(slug, restaurant.id),
  ]);

  const orderingEnabled = session !== null && !readonly;

  return (
    <CartProvider>
      <div
        className="flex min-h-screen flex-col"
        style={{ ['--tenant-accent' as string]: restaurant.accentColor }}
      >
        <header className="sticky top-0 z-20 bg-white">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold">{restaurant.name}</h1>
              {session && <p className="text-sm text-neutral-500">Mesa {session.tableNumber}</p>}
            </div>
          </div>
          <CategoryNav categories={categories.map((c) => ({ id: c.id, name: c.name }))} />
        </header>

        {!session && (
          <p className="bg-neutral-100 px-4 py-2 text-center text-sm text-neutral-600">
            Estás viendo la carta. Escaneá el QR de tu mesa para pedir.
          </p>
        )}
        {session && readonly && (
          <p className="bg-neutral-100 px-4 py-2 text-center text-sm text-neutral-600">
            Este local no está aceptando pedidos por el momento.
          </p>
        )}

        <main className="flex-1 px-4 pb-28">
          {categories.map((category) => (
            <section key={category.id} id={`cat-${category.id}`} className="scroll-mt-28 py-4">
              <h2 className="mb-3 text-base font-semibold">{category.name}</h2>
              <ul className="flex flex-col gap-3">
                {category.items.map((item) => (
                  <ProductCard key={item.id} item={item} orderingEnabled={orderingEnabled} />
                ))}
              </ul>
            </section>
          ))}
        </main>

        <footer className="pb-6 text-center text-xs text-neutral-400">Powered by OmegaSGI</footer>

        {orderingEnabled && <CartBar slug={slug} />}
      </div>
    </CartProvider>
  );
}
