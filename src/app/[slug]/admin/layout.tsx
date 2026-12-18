import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getOwnerAccess } from '@/lib/data/staff';
import { staffLogoutAction } from '@/lib/actions/staff-auth';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const NAV_ITEMS = [
  { href: '', label: 'Panel' },
  { href: '/menu', label: 'Menú' },
  { href: '/mesas', label: 'Mesas' },
  { href: '/marca', label: 'Marca' },
  { href: '/pedidos', label: 'Pedidos' },
];

/**
 * Gate de acceso centralizado para todo /{slug}/admin/*: a diferencia de
 * /{slug}/cocina (que acepta kitchen u owner y no tiene sub-rutas), acá sí
 * vale la pena resolverlo una sola vez en el layout en vez de repetirlo en
 * cada page.tsx — las sub-páginas solo necesitan restaurant.id para sus
 * propias queries, ya no re-validan el rol.
 */
export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const access = await getOwnerAccess(restaurant.id);

  if (access.state === 'unauthenticated') {
    redirect(`/${slug}/login`);
  }

  if (access.state === 'forbidden') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold">Sin acceso</h1>
        <p className="max-w-sm text-neutral-500">
          Este usuario no tiene permiso de dueño en este local.
        </p>
        <a href={`/${slug}/login`} className="text-sm underline">
          Volver a intentar con otra cuenta
        </a>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="font-semibold text-neutral-900">{restaurant.name}</p>
          <div className="flex items-center gap-3 text-sm text-neutral-500">
            <span className="hidden sm:inline">{access.staff.displayName}</span>
            <form action={staffLogoutAction.bind(null, slug)}>
              <button type="submit" className="rounded-lg border border-neutral-200 px-3 py-1.5">
                Salir
              </button>
            </form>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={`/${slug}/admin${item.href}`}
              className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
