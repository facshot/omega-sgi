'use client';

import { useState, useTransition } from 'react';

import type { AdminTable } from '@/lib/data/tables';
import {
  closeTableSessionAction,
  createTableAction,
  deleteTableAction,
  regenerateQrTokenAction,
  toggleTableActiveAction,
} from '@/lib/actions/tables';

export function TablesEditor({
  slug,
  restaurantId,
  initialTables,
}: {
  slug: string;
  restaurantId: string;
  initialTables: AdminTable[];
}) {
  const [tables] = useState(initialTables);
  const [newNumber, setNewNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function refreshAfter(action: () => Promise<{ error: string } | null>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result?.error) setError(result.error);
      else window.location.reload();
    });
  }

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const number = Number(newNumber);
    if (!number) return;
    refreshAfter(() => createTableAction(slug, restaurantId, { number }));
    setNewNumber('');
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            value={newNumber}
            onChange={(event) => setNewNumber(event.target.value)}
            placeholder="N° de mesa"
            type="number"
            min="1"
            className="h-11 w-32 rounded-lg border border-neutral-300 px-3 text-base"
          />
          <button
            type="submit"
            disabled={isPending}
            className="h-11 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Agregar mesa
          </button>
        </form>
        <a
          href={`/${slug}/admin/mesas/qr-pdf`}
          className="h-11 rounded-lg border border-neutral-300 px-4 text-sm font-medium leading-[2.75rem]"
        >
          Descargar QRs (PDF)
        </a>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {tables.length === 0 ? (
        <p className="text-sm text-neutral-500">Todavía no hay mesas. Creá la primera arriba.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tables.map((table) => (
            <li
              key={table.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-white p-4"
            >
              <p className="text-base font-semibold text-neutral-900">Mesa {table.number}</p>
              {!table.isActive && <span className="text-xs text-neutral-400">(inactiva)</span>}
              {table.openSessionId && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                  Sesión abierta
                </span>
              )}

              <div className="ml-auto flex flex-wrap items-center gap-3 text-sm">
                {table.openSessionId && (
                  <button
                    type="button"
                    onClick={() => refreshAfter(() => closeTableSessionAction(slug, table.openSessionId!))}
                    className="text-neutral-700 underline"
                  >
                    Cerrar mesa
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => refreshAfter(() => toggleTableActiveAction(slug, table.id, !table.isActive))}
                  className="text-neutral-500 underline"
                >
                  {table.isActive ? 'Desactivar' : 'Activar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('¿Rotar el código QR de esta mesa? El QR impreso actual dejará de funcionar.')) {
                      refreshAfter(() => regenerateQrTokenAction(slug, table.id));
                    }
                  }}
                  className="text-neutral-500 underline"
                >
                  Rotar QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`¿Eliminar la mesa ${table.number}?`)) {
                      refreshAfter(() => deleteTableAction(slug, table.id));
                    }
                  }}
                  className="text-red-600 underline"
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
