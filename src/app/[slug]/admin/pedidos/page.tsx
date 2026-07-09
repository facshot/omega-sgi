import { redirect } from 'next/navigation';

import { getRestaurantBySlug } from '@/lib/data/restaurant';
import { getOrderHistory, type OrderHistoryStatus } from '@/lib/data/order-history';
import { formatPrice } from '@/lib/format';

const STATUS_LABEL: Record<OrderHistoryStatus, string> = {
  pending: 'Pendiente',
  preparing: 'Preparando',
  ready: 'Listo',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

const VALID_STATUSES = Object.keys(STATUS_LABEL) as OrderHistoryStatus[];

export default async function AdminOrderHistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; from?: string; to?: string; page?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) redirect(`/${slug}`);

  const status = VALID_STATUSES.includes(query.status as OrderHistoryStatus)
    ? (query.status as OrderHistoryStatus)
    : undefined;
  const page = Math.max(0, Number(query.page) || 0);

  const { orders, totalCount, pageSize } = await getOrderHistory(restaurant.id, {
    status,
    from: query.from ? new Date(query.from).toISOString() : undefined,
    to: query.to ? new Date(query.to).toISOString() : undefined,
    page,
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function pageHref(nextPage: number) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    params.set('page', String(nextPage));
    return `/${slug}/admin/pedidos?${params.toString()}`;
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <label className="flex flex-col gap-1 text-xs text-neutral-500">
          Estado
          <select
            name="status"
            defaultValue={status ?? ''}
            className="h-10 rounded-lg border border-neutral-300 px-2 text-sm"
          >
            <option value="">Todos</option>
            {VALID_STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-500">
          Desde
          <input
            type="date"
            name="from"
            defaultValue={query.from ?? ''}
            className="h-10 rounded-lg border border-neutral-300 px-2 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-500">
          Hasta
          <input
            type="date"
            name="to"
            defaultValue={query.to ?? ''}
            className="h-10 rounded-lg border border-neutral-300 px-2 text-sm"
          />
        </label>
        <button type="submit" className="h-10 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white">
          Filtrar
        </button>
      </form>

      {orders.length === 0 ? (
        <p className="text-sm text-neutral-500">No hay pedidos para este filtro.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {orders.map((order) => (
            <li
              key={order.id}
              className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 text-sm"
            >
              <div>
                <p className="font-medium text-neutral-900">
                  Mesa {order.tableNumber} · {STATUS_LABEL[order.status]}
                </p>
                <p className="text-neutral-500">
                  {new Date(order.createdAt).toLocaleString('es-AR')} · {order.itemCount} items
                </p>
              </div>
              <p className="font-semibold text-neutral-900">{formatPrice(order.total)}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between text-sm text-neutral-500">
        <a
          href={page > 0 ? pageHref(page - 1) : undefined}
          className={page > 0 ? 'underline' : 'pointer-events-none opacity-40'}
        >
          Anterior
        </a>
        <span>
          Página {page + 1} de {totalPages}
        </span>
        <a
          href={page + 1 < totalPages ? pageHref(page + 1) : undefined}
          className={page + 1 < totalPages ? 'underline' : 'pointer-events-none opacity-40'}
        >
          Siguiente
        </a>
      </div>
    </div>
  );
}
