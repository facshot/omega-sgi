'use client';

import { useEffect } from 'react';

export default function KdsError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-neutral-950 px-6 text-center text-neutral-100">
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="max-w-sm text-neutral-400">
        La cocina tuvo un error inesperado. Probá de nuevo — los pedidos siguen a salvo en la base.
      </p>
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="rounded-full bg-neutral-100 px-6 py-3 font-semibold text-neutral-950"
      >
        Reintentar
      </button>
    </main>
  );
}
