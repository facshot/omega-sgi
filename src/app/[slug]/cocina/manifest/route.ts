import { NextResponse } from 'next/server';

import { getRestaurantBySlug } from '@/lib/data/restaurant';

/**
 * Manifest propio de la cocina de cada tenant (no el `app/manifest.ts` raíz):
 * así "Agregar a pantalla de inicio" desde /{slug}/cocina abre directo esa
 * cocina, no la landing genérica de OmegaSGI. Referenciado desde
 * `generateMetadata` de la página de cocina — ver docs/decisiones.md, fase 6.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  const name = restaurant ? `${restaurant.name} — Cocina` : 'OmegaSGI Cocina';

  return NextResponse.json(
    {
      name,
      short_name: 'Cocina',
      start_url: `/${slug}/cocina`,
      display: 'standalone',
      background_color: '#0a0a0a',
      theme_color: '#0a0a0a',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: '/icons/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
}
