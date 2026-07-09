import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getTablesForOwner } from '@/lib/data/tables';

import { TablesEditor } from './_components/tables-editor';

export default async function AdminTablesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const tables = await getTablesForOwner(restaurant.id);

  return <TablesEditor slug={slug} restaurantId={restaurant.id} initialTables={tables} />;
}
