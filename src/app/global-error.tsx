'use client';

import './globals.css';

export default function GlobalError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="es">
      <body>
        <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
          <h1 className="text-2xl font-semibold">Algo salió mal</h1>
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
      </body>
    </html>
  );
}
