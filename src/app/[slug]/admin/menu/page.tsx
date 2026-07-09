import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getMenuForOwner } from '@/lib/data/admin-menu';

import { MenuEditor } from './_components/menu-editor';

export default async function AdminMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const categories = await getMenuForOwner(restaurant.id);

  return <MenuEditor slug={slug} restaurantId={restaurant.id} initialCategories={categories} />;
}
