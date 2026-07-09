import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';

import { BrandingEditor } from './_components/branding-editor';

export default async function AdminBrandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  return (
    <BrandingEditor
      slug={slug}
      restaurantId={restaurant.id}
      initialLogoUrl={restaurant.logoUrl}
      initialCoverUrl={restaurant.coverUrl}
      initialAccentColor={restaurant.accentColor}
    />
  );
}
