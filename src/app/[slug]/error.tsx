'use client';

import { useEffect } from 'react';

export default function RestaurantError({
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
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="max-w-sm text-neutral-500">
        Tuvimos un error inesperado. Probá de nuevo en unos segundos.
      </p>
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="rounded-full bg-neutral-900 px-6 py-3 text-white"
      >
        Reintentar
      </button>
    </main>
  );
}
