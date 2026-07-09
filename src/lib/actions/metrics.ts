'use server';

import { getOwnerMetrics, type OwnerMetrics, type OwnerMetricsRange } from '@/lib/data/metrics';

export async function getOwnerMetricsAction(
  restaurantId: string,
  range: OwnerMetricsRange,
): Promise<OwnerMetrics> {
  return getOwnerMetrics(restaurantId, range);
}
