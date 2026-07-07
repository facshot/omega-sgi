'use client';

import { useEffect, useState } from 'react';

import { formatPrice } from '@/lib/format';
import type { OrderStatus, OrderWithItems } from '@/lib/data/orders';

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Tu pedido llegó a la cocina 🔥',
  preparing: 'Se está preparando 👩‍🍳',
  ready: '¡Listo! Ya te lo traen 🛎️',
  delivered: 'Entregado ✅',
  cancelled: 'Pedido cancelado',
};

const POLL_INTERVAL_MS = 4000;

export function OrderStatusList({
  slug,
  initialOrders,
}: {
  slug: string;
  initialOrders: OrderWithItems[];
}) {
  const [orders, setOrders] = useState(initialOrders);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch(`/${slug}/pedido/status`, { cache: 'no-store' });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { orders: OrderWithItems[] };
          setOrders(data.orders);
        }
      } catch {
        // Sin red: nos quedamos con el último estado conocido y reintentamos en el próximo tick.
      }
    }

    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [slug]);

  return (
    <ul className="flex flex-col gap-4">
      {orders.map((order) => (
        <li key={order.id} className="rounded-2xl border border-neutral-200 p-4">
          <p className="text-base font-semibold">{STATUS_LABEL[order.status]}</p>
          <ul className="mt-3 flex flex-col gap-1 text-sm text-neutral-600">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2">
                <span>
                  {item.quantity}× {item.name}
                </span>
                <span>{formatPrice(item.priceSnapshot * item.quantity)}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
