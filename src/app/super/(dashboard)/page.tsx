import Link from 'next/link';

import { getPlatformMetrics, getTenantList } from '@/lib/data/platform';
import { formatPrice } from '@/lib/format';

import { TenantList } from './_components/tenant-list';

export default async function SuperAdminDashboardPage() {
  const [metrics, tenants] = await Promise.all([getPlatformMetrics(), getTenantList()]);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <MetricCard label="Tenants activos" value={String(metrics.tenantsActive)} />
        <MetricCard label="Tenants en trial" value={String(metrics.tenantsTrial)} />
        <MetricCard label="Pedidos totales" value={String(metrics.totalOrders)} />
        <MetricCard label="MRR estimado" value={formatPrice(metrics.mrrEstimate)} />
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-100">Restaurantes</h2>
        <Link
          href="/super/nuevo"
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-500"
        >
          + Nuevo restaurante
        </Link>
      </div>

      <TenantList tenants={tenants} />
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-neutral-100">{value}</p>
    </div>
  );
}
