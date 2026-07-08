'use client';

import { useState, useTransition } from 'react';

import { staffLoginAction } from '@/lib/actions/staff-auth';

export function LoginForm({ slug }: { slug: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await staffLoginAction(slug, { email, password });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
        Email
        <input
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-11 rounded-lg border border-neutral-300 px-3 text-base"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
        Contraseña
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-11 rounded-lg border border-neutral-300 px-3 text-base"
        />
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="mt-2 h-11 rounded-lg bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
      >
        {isPending ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
