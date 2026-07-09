import 'server-only';

import { createClient } from '@/lib/supabase/server';

export type PlatformMetrics = {
  tenantsActive: number;
  tenantsTrial: number;
  tenantsSuspended: number;
  totalOrders: number;
  mrrEstimate: number;
};

/** Agregación real vive en la RPC get_platform_metrics (fase 5, valida super_admin adentro). */
export async function getPlatformMetrics(): Promise<PlatformMetrics> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_platform_metrics');

  if (error || !data) {
    return { tenantsActive: 0, tenantsTrial: 0, tenantsSuspended: 0, totalOrders: 0, mrrEstimate: 0 };
  }

  return data as PlatformMetrics;
}

export type TenantRow = {
  id: string;
  slug: string;
  name: string;
  status: 'trial' | 'active' | 'suspended';
  plan: 'base' | 'full';
  trialEndsAt: string | null;
  createdAt: string;
};

/** Sin paginar: el volumen esperado de tenants para este proyecto no lo justifica todavía. */
export async function getTenantList(): Promise<TenantRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('restaurants')
    .select('id, slug, name, status, plan, trial_ends_at, created_at')
    .order('created_at', { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status as TenantRow['status'],
    plan: row.plan as TenantRow['plan'],
    trialEndsAt: row.trial_ends_at,
    createdAt: row.created_at,
  }));
}
