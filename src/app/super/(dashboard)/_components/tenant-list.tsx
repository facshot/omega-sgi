'use client';

import { useState, useTransition } from 'react';

import {
  extendTrialAction,
  reactivateTenantAction,
  suspendTenantAction,
} from '@/lib/actions/tenants';
import type { TenantRow } from '@/lib/data/platform';

const STATUS_LABEL: Record<TenantRow['status'], string> = {
  trial: 'Trial',
  active: 'Activo',
  suspended: 'Suspendido',
};

const STATUS_CLASS: Record<TenantRow['status'], string> = {
  trial: 'bg-amber-500/15 text-amber-400',
  active: 'bg-emerald-500/15 text-emerald-400',
  suspended: 'bg-red-500/15 text-red-400',
};

export function TenantList({ tenants }: { tenants: TenantRow[] }) {
  if (tenants.length === 0) {
    return <p className="text-sm text-neutral-500">Todavía no hay restaurantes dados de alta.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {tenants.map((tenant) => (
        <TenantRowCard key={tenant.id} tenant={tenant} />
      ))}
    </div>
  );
}

function TenantRowCard({ tenant }: { tenant: TenantRow }) {
  const [error, setError] = useState<string | null>(null);
  const [trialDays, setTrialDays] = useState(14);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ error: string } | null>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-neutral-100">{tenant.name}</p>
          <p className="text-sm text-neutral-500">
            /{tenant.slug} · plan {tenant.plan}
            {tenant.status === 'trial' && tenant.trialEndsAt
              ? ` · trial hasta ${new Date(tenant.trialEndsAt).toLocaleDateString('es-AR')}`
              : ''}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_CLASS[tenant.status]}`}>
          {STATUS_LABEL[tenant.status]}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {tenant.status === 'suspended' ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => reactivateTenantAction(tenant.id))}
            className="rounded-lg border border-emerald-800 px-3 py-1.5 text-sm text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-60"
          >
            Reactivar
          </button>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => suspendTenantAction(tenant.id))}
            className="rounded-lg border border-red-900 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-60"
          >
            Suspender
          </button>
        )}

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={1}
            max={90}
            value={trialDays}
            onChange={(event) => setTrialDays(Number(event.target.value))}
            className="h-9 w-16 rounded-lg border border-neutral-700 bg-neutral-900 px-2 text-sm text-neutral-100"
          />
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => extendTrialAction(tenant.id, { days: trialDays }))}
            className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800 disabled:opacity-60"
          >
            Extender trial (días)
          </button>
        </div>

        <a
          href={`/${tenant.slug}`}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-sm text-violet-400 underline"
        >
          Ver carta
        </a>
      </div>

      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
