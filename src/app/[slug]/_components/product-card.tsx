'use client';

import { useState } from 'react';

import { formatPrice } from '@/lib/format';

import { useCart } from './cart-context';

export function ProductCard({
  item,
  orderingEnabled,
}: {
  item: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    imageUrl: string | null;
    isAvailable: boolean;
  };
  orderingEnabled: boolean;
}) {
  const { addToCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const disabled = !item.isAvailable || !orderingEnabled;

  return (
    <li className="flex gap-3 rounded-2xl border border-neutral-200 p-3">
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- product photos come from Storage in Fase 4, not next/image-optimized yet.
        <img
          src={item.imageUrl}
          alt={item.name}
          className="h-20 w-20 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-xl bg-neutral-100" aria-hidden />
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-base font-medium">{item.name}</span>
          <span className="shrink-0 text-base font-semibold">{formatPrice(item.price)}</span>
        </div>
        {item.description && (
          <p className="line-clamp-2 text-sm text-neutral-500">{item.description}</p>
        )}

        {!item.isAvailable ? (
          <span className="mt-1 inline-block w-fit rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-600">
            Agotado
          </span>
        ) : orderingEnabled ? (
          <div className="mt-1 flex items-center gap-2">
            <div className="flex items-center rounded-full border border-neutral-300">
              <button
                type="button"
                aria-label="Restar"
                className="flex h-11 w-11 items-center justify-center text-lg"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="w-6 text-center text-sm font-medium">{quantity}</span>
              <button
                type="button"
                aria-label="Sumar"
                className="flex h-11 w-11 items-center justify-center text-lg"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              >
                +
              </button>
            </div>
            <button
              type="button"
              disabled={disabled}
              className="h-11 flex-1 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-white [--accent:var(--tenant-accent)] active:opacity-80"
              onClick={() => {
                addToCart({ menuItemId: item.id, name: item.name, price: item.price }, quantity);
                setQuantity(1);
                setJustAdded(true);
                setTimeout(() => setJustAdded(false), 1200);
              }}
            >
              {justAdded ? 'Agregado ✓' : 'Agregar'}
            </button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
