'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';

import { createTenantAction, type CreateTenantState } from '@/lib/actions/tenants';

const DEFAULT_ACCENT = '#D85A30';

const inputClass =
  'h-11 rounded-lg border border-neutral-700 bg-neutral-900 px-3 text-base text-neutral-100 focus:border-violet-500 focus:outline-none';

export function TenantWizard() {
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState(DEFAULT_ACCENT);
  const [plan, setPlan] = useState<'base' | 'full'>('base');
  const [trialDays, setTrialDays] = useState(14);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerDisplayName, setOwnerDisplayName] = useState('');
  const [tableCount, setTableCount] = useState(10);

  const [result, setResult] = useState<CreateTenantState>(null);
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const outcome = await createTenantAction({
        slug,
        name,
        description,
        accentColor,
        plan,
        trialDays,
        ownerEmail,
        ownerDisplayName,
        tableCount,
      });
      setResult(outcome);
    });
  }

  if (result && 'success' in result) {
    return <SuccessScreen result={result} />;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Section title="Restaurante">
        <Field label="Nombre">
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Slug (url)" hint="Solo minúsculas, números y guiones, ej. la-esquina">
          <input
            required
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Descripción (opcional)">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={inputClass}
            rows={2}
          />
        </Field>
        <Field label="Color de acento">
          <input
            type="color"
            value={accentColor}
            onChange={(event) => setAccentColor(event.target.value)}
            className="h-11 w-16 rounded-lg border border-neutral-700 bg-neutral-900"
          />
        </Field>
        <Field label="Plan">
          <select value={plan} onChange={(event) => setPlan(event.target.value as 'base' | 'full')} className={inputClass}>
            <option value="base">Base</option>
            <option value="full">Full</option>
          </select>
        </Field>
        <Field label="Días de trial" hint="0 = activar directo, sin trial">
          <input
            type="number"
            min={0}
            max={90}
            value={trialDays}
            onChange={(event) => setTrialDays(Number(event.target.value))}
            className={inputClass}
          />
        </Field>
      </Section>

      <Section title="Dueño">
        <Field label="Nombre">
          <input
            required
            value={ownerDisplayName}
            onChange={(event) => setOwnerDisplayName(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Email">
          <input
            type="email"
            required
            value={ownerEmail}
            onChange={(event) => setOwnerEmail(event.target.value)}
            className={inputClass}
          />
        </Field>
      </Section>

      <Section title="Mesas iniciales">
        <Field label="Cantidad de mesas">
          <input
            type="number"
            min={1}
            max={100}
            value={tableCount}
            onChange={(event) => setTableCount(Number(event.target.value))}
            className={inputClass}
          />
        </Field>
      </Section>

      {result && 'error' in result && <p className="text-sm text-red-400">{result.error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="h-11 rounded-lg bg-violet-600 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
      >
        {isPending ? 'Creando…' : 'Crear restaurante'}
      </button>
    </form>
  );
}

function SuccessScreen({
  result,
}: {
  result: { success: true; slug: string; ownerEmail: string; ownerPassword: string };
}) {
  return (
    <div className="rounded-xl border border-emerald-900 bg-emerald-500/10 p-5">
      <h2 className="font-semibold text-emerald-400">Restaurante creado</h2>
      <p className="mt-1 text-sm text-neutral-400">
        Pasale estas credenciales al dueño por tu canal habitual — no se muestran de nuevo.
      </p>
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        <div className="flex justify-between border-b border-neutral-800 pb-2">
          <dt className="text-neutral-500">Email</dt>
          <dd className="font-mono text-neutral-100">{result.ownerEmail}</dd>
        </div>
        <div className="flex justify-between border-b border-neutral-800 pb-2">
          <dt className="text-neutral-500">Contraseña</dt>
          <dd className="font-mono text-neutral-100">{result.ownerPassword}</dd>
        </div>
      </dl>
      <div className="mt-4 flex gap-3 text-sm">
        <a href={`/${result.slug}/admin`} className="text-violet-400 underline">
          Ir al panel del dueño
        </a>
        <Link href="/super" className="text-neutral-400 underline">
          Volver al listado
        </Link>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
      <legend className="px-1 text-sm font-semibold text-neutral-100">{title}</legend>
      <div className="mt-2 flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-neutral-300">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-neutral-500">{hint}</span>}
    </label>
  );
}
