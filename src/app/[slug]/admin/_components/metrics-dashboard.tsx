'use client';

import { useState, useTransition } from 'react';

import { getOwnerMetricsAction } from '@/lib/actions/metrics';
import type { OwnerMetrics, OwnerMetricsRange } from '@/lib/data/metrics';
import { formatPrice } from '@/lib/format';

const RANGE_LABEL: Record<OwnerMetricsRange, string> = { today: 'Hoy', week: 'Últimos 7 días' };

export function MetricsDashboard({
  restaurantId,
  initialRange,
  initialMetrics,
}: {
  restaurantId: string;
  initialRange: OwnerMetricsRange;
  initialMetrics: OwnerMetrics;
}) {
  const [range, setRange] = useState(initialRange);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [isPending, startTransition] = useTransition();

  function selectRange(next: OwnerMetricsRange) {
    setRange(next);
    startTransition(async () => {
      setMetrics(await getOwnerMetricsAction(restaurantId, next));
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {(Object.keys(RANGE_LABEL) as OwnerMetricsRange[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => selectRange(key)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
              range === key
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-200 text-neutral-600'
            }`}
          >
            {RANGE_LABEL[key]}
          </button>
        ))}
      </div>

      <div className={`grid grid-cols-2 gap-3 ${isPending ? 'opacity-60' : ''}`}>
        <MetricCard label="Facturación" value={formatPrice(metrics.revenue)} />
        <MetricCard label="Pedidos" value={String(metrics.orderCount)} />
        <MetricCard label="Ticket promedio" value={formatPrice(metrics.avgTicket)} />
        <MetricCard
          label="Producto top"
          value={metrics.topProducts[0]?.name ?? '—'}
          small
        />
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Top 5 productos</h2>
        {metrics.topProducts.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">Sin ventas entregadas en este período.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-2 text-sm">
            {metrics.topProducts.map((product, index) => (
              <li key={product.name} className="flex justify-between border-b border-neutral-100 pb-2">
                <span>
                  {index + 1}. {product.name}
                </span>
                <span className="text-neutral-500">{product.quantity} un.</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`mt-1 font-semibold text-neutral-900 ${small ? 'truncate text-base' : 'text-2xl'}`}>
        {value}
      </p>
    </div>
  );
}
