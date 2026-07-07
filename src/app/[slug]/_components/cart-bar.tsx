'use client';

import { useState, useTransition } from 'react';

import { createOrderAction } from '@/lib/actions/orders';
import { formatPrice } from '@/lib/format';

import { useCart } from './cart-context';

export function CartBar({ slug }: { slug: string }) {
  const { lines, totalCents, totalItems, setQuantity } = useCart();
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (lines.length === 0) return null;

  function confirmOrder() {
    setError(null);
    startTransition(async () => {
      const result = await createOrderAction(slug, {
        items: lines.map((line) => ({ menuItemId: line.menuItemId, quantity: line.quantity })),
        customerNote: note || undefined,
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/50">
          <div className="max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Tu pedido</h2>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center text-xl text-neutral-500"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <ul className="flex flex-col gap-3">
              {lines.map((line) => (
                <li key={line.menuItemId} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{line.name}</p>
                    <p className="text-sm text-neutral-500">{formatPrice(line.price)}</p>
                  </div>
                  <div className="flex items-center rounded-full border border-neutral-300">
                    <button
                      type="button"
                      aria-label="Restar"
                      className="flex h-11 w-11 items-center justify-center text-lg"
                      onClick={() => setQuantity(line.menuItemId, line.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm font-medium">{line.quantity}</span>
                    <button
                      type="button"
                      aria-label="Sumar"
                      className="flex h-11 w-11 items-center justify-center text-lg"
                      onClick={() => setQuantity(line.menuItemId, line.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <label className="mt-4 block text-sm font-medium text-neutral-700">
              Notas para cocina (opcional)
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={280}
                rows={2}
                className="mt-1 w-full rounded-xl border border-neutral-300 p-2 text-sm"
                placeholder="Ej: sin cebolla, punto de la carne, etc."
              />
            </label>

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <button
              type="button"
              disabled={isPending}
              onClick={confirmOrder}
              className="mt-4 h-12 w-full rounded-full bg-[var(--tenant-accent)] text-base font-semibold text-white disabled:opacity-60"
            >
              {isPending ? 'Enviando…' : `Confirmar pedido · ${formatPrice(totalCents)}`}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed inset-x-4 bottom-4 z-30 flex h-14 items-center justify-between rounded-full bg-neutral-900 px-5 text-white shadow-lg"
      >
        <span className="text-sm font-medium">{totalItems} producto(s)</span>
        <span className="text-base font-semibold">Pedir · {formatPrice(totalCents)}</span>
      </button>
    </>
  );
}
