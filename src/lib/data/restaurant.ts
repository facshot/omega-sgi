import 'server-only';

import { cache } from 'react';

import { createServiceClient } from '@/lib/supabase/service';

export type Restaurant = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  accentColor: string;
  status: 'trial' | 'active' | 'suspended';
  planTrialEndsAt: string | null;
};

/**
 * Anon visitors never query Postgres directly (see RLS policies: no grants
 * to `anon`), so every customer-facing read goes through the service role
 * here, scoped down to only the public-safe columns.
 */
export const getRestaurantBySlug = cache(async (slug: string): Promise<Restaurant | null> => {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('restaurants')
    .select('id, slug, name, description, logo_url, cover_url, accent_color, status, trial_ends_at')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description,
    logoUrl: data.logo_url,
    coverUrl: data.cover_url,
    accentColor: data.accent_color,
    status: data.status as Restaurant['status'],
    planTrialEndsAt: data.trial_ends_at,
  };
});

export type RestaurantAccess =
  { state: 'ok'; readonly: boolean } | { state: 'not_found' } | { state: 'suspended' };

export function getRestaurantAccess(restaurant: Restaurant | null): RestaurantAccess {
  if (!restaurant) return { state: 'not_found' };
  if (restaurant.status === 'suspended') return { state: 'suspended' };

  const trialExpired =
    restaurant.status === 'trial' &&
    !!restaurant.planTrialEndsAt &&
    new Date(restaurant.planTrialEndsAt) < new Date();

  return { state: 'ok', readonly: trialExpired };
}
