import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getOwnerMetrics } from '@/lib/data/metrics';

import { MetricsDashboard } from './_components/metrics-dashboard';

export default async function AdminDashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const initialMetrics = await getOwnerMetrics(restaurant.id, 'today');

  return <MetricsDashboard restaurantId={restaurant.id} initialRange="today" initialMetrics={initialMetrics} />;
}
