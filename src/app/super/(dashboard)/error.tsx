'use client';

import { useEffect } from 'react';

export default function SuperAdminError({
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
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0B0B0F] px-6 text-center">
      <h1 className="text-xl font-semibold text-neutral-100">Algo salió mal</h1>
      <p className="max-w-sm text-neutral-500">Tuvimos un error inesperado. Probá de nuevo.</p>
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="rounded-lg bg-violet-500 px-6 py-3 font-semibold text-white"
      >
        Reintentar
      </button>
    </main>
  );
}
