'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { advanceOrderStatusAction, cancelOrderAction } from '@/lib/actions/kds';
import { staffLogoutAction } from '@/lib/actions/staff-auth';
import { createClient } from '@/lib/supabase/client';
import type { KdsOrder, KdsOrderStatus } from '@/lib/data/kds';

const NEXT_LABEL: Record<KdsOrderStatus, string> = {
  pending: 'Empezar a preparar',
  preparing: 'Marcar listo',
  ready: 'Marcar entregado',
};

const CANCELLABLE_STATUSES: KdsOrderStatus[] = ['pending', 'preparing'];

// Umbrales de urgencia por tiempo (minutos). No hay UI para editarlos todavia
// (seria fase 4, panel del dueño) — ver docs/decisiones.md.
const AMBER_AFTER_MIN = 5;
const RED_AFTER_MIN = 10;

const REFETCH_DEBOUNCE_MS = 300;
const SAFETY_REFETCH_MS = 30_000;
const FLASH_DURATION_MS = 1500;

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

async function fetchActiveOrders(restaurantId: string): Promise<KdsOrder[]> {
  const supabase = createClient();

  const { data: orders } = await supabase
    .from('orders')
    .select('id, status, customer_note, created_at, table_sessions(tables(number))')
    .eq('restaurant_id', restaurantId)
    .in('status', ['pending', 'preparing', 'ready'])
    .order('created_at', { ascending: true });

  if (!orders || orders.length === 0) return [];

  const { data: items } = await supabase
    .from('order_items')
    .select('id, order_id, item_name_snapshot, quantity, note')
    .in(
      'order_id',
      orders.map((order) => order.id),
    );

  return orders.map((order) => ({
    id: order.id,
    status: order.status as KdsOrderStatus,
    customerNote: order.customer_note,
    createdAt: order.created_at,
    tableNumber: order.table_sessions?.tables?.number ?? 0,
    items: (items ?? [])
      .filter((item) => item.order_id === order.id)
      .map((item) => ({
        id: item.id,
        name: item.item_name_snapshot,
        quantity: item.quantity,
        note: item.note,
      })),
  }));
}

function urgencyColor(elapsedMin: number): string {
  if (elapsedMin >= RED_AFTER_MIN) return '#E5484D';
  if (elapsedMin >= AMBER_AFTER_MIN) return '#F5A623';
  return '#3FB950';
}

export function KdsBoard({
  slug,
  restaurantId,
  staffDisplayName,
  initialOrders,
}: {
  slug: string;
  restaurantId: string;
  staffDisplayName: string;
  initialOrders: KdsOrder[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [pendingId, setPendingId] = useState<string | null>(null);

  const knownIdsRef = useRef(new Set(initialOrders.map((order) => order.id)));
  const soundEnabledRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const playSound = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || !soundEnabledRef.current) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  }, []);

  const refetch = useCallback(async () => {
    const fresh = await fetchActiveOrders(restaurantId);
    const newIds = fresh.map((order) => order.id).filter((id) => !knownIdsRef.current.has(id));

    if (newIds.length > 0) {
      playSound();
      setFlashIds((prev) => new Set([...prev, ...newIds]));
      setTimeout(() => {
        setFlashIds((prev) => {
          const next = new Set(prev);
          newIds.forEach((id) => next.delete(id));
          return next;
        });
      }, FLASH_DURATION_MS);
    }

    knownIdsRef.current = new Set(fresh.map((order) => order.id));
    setOrders(fresh);
  }, [restaurantId, playSound]);

  const scheduleRefetch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(refetch, REFETCH_DEBOUNCE_MS);
  }, [refetch]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Realtime primero, pero nunca confiamos solo en eventos parciales:
  // reconectar, volver a estar online, o recuperar foco disparan una
  // reconstruccion 100% desde la DB (ver docs/decisiones.md, fase 3).
  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;

    // El join real se difiere un tick (setTimeout 0), no se dispara en el
    // cuerpo del efecto: en dev, React StrictMode monta > desmonta > monta
    // el mismo efecto de forma sincronica para detectar cleanups faltantes.
    // El Realtime local (y aparentemente tambien el hosted -- ver
    // docs/decisiones.md fase 3) tiene una condicion de carrera donde un
    // phx_join pegado a un phx_leave del mismo canal hace que el servidor
    // rechace la resuscripcion con "invalid column for filter", perdiendo el
    // canal en silencio. Al diferir el join, el desmontaje fantasma de
    // StrictMode cancela el timer ANTES de que se llegue a abrir el canal, y
    // solo el montaje real (el segundo) efectivamente se suscribe -- sin
    // join+leave+join de por medio. Verificado con una trace de websocket.
    const setupTimer = setTimeout(() => {
      channel = supabase
        .channel(`kds-${restaurantId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` },
          scheduleRefetch,
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'order_items',
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          scheduleRefetch,
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setConnectionStatus('connected');
            refetch();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setConnectionStatus('disconnected');
          }
        });
    }, 0);

    function handleOnline() {
      refetch();
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') refetch();
    }

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    const safetyInterval = setInterval(refetch, SAFETY_REFETCH_MS);
    const clockInterval = setInterval(() => setNow(Date.now()), 15_000);

    return () => {
      clearTimeout(setupTimer);
      if (channel) supabase.removeChannel(channel);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(safetyInterval);
      clearInterval(clockInterval);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch/scheduleRefetch son estables via useCallback([restaurantId]).
  }, [restaurantId]);

  function enableSound() {
    audioCtxRef.current ??= new AudioContext();
    audioCtxRef.current.resume();
    setSoundEnabled(true);
  }

  async function handleAdvance(order: KdsOrder) {
    setPendingId(order.id);
    await advanceOrderStatusAction(order.id, order.status);
    setPendingId(null);
    refetch();
  }

  async function handleCancel(order: KdsOrder) {
    setPendingId(order.id);
    await cancelOrderAction(order.id);
    setPendingId(null);
    refetch();
  }

  const pendingCount = orders.filter((order) => order.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#14161A] text-neutral-100">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-800 bg-[#14161A] px-4 py-3">
        <div className="flex items-center gap-4">
          <p className="text-lg font-bold">Pendientes: {pendingCount}</p>
          <span className="flex items-center gap-2 text-sm text-neutral-400">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: connectionStatus === 'connected' ? '#3FB950' : '#E5484D' }}
            />
            {connectionStatus === 'connected' ? 'Conectado' : 'Reconectando…'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-sm text-neutral-400">
          {!soundEnabled && (
            <button
              type="button"
              onClick={enableSound}
              className="h-9 rounded-lg border border-neutral-700 px-3 text-neutral-200"
            >
              Activar sonido
            </button>
          )}
          <span className="hidden sm:inline">{staffDisplayName}</span>
          <button
            type="button"
            onClick={() => staffLogoutAction(slug)}
            className="h-9 rounded-lg border border-neutral-700 px-3 text-neutral-200"
          >
            Salir
          </button>
        </div>
      </header>

      {orders.length === 0 ? (
        <p className="p-8 text-center text-neutral-500">No hay pedidos activos.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orders.map((order) => {
            const elapsedMin = Math.max(
              0,
              Math.floor((now - new Date(order.createdAt).getTime()) / 60_000),
            );
            return (
              <li
                key={order.id}
                className={`rounded-lg border-t-4 bg-[#1C1F26] p-4 transition-colors ${
                  flashIds.has(order.id) ? 'bg-neutral-700' : ''
                }`}
                style={{ borderTopColor: urgencyColor(elapsedMin) }}
              >
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-bold">Mesa {order.tableNumber}</p>
                  <p className="text-sm text-neutral-400">{elapsedMin} min</p>
                </div>

                <ul className="mt-3 flex flex-col gap-1 text-[15px] text-neutral-100">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}× {item.name}
                      {item.note && (
                        <span className="block text-sm text-neutral-400">{item.note}</span>
                      )}
                    </li>
                  ))}
                </ul>

                {order.customerNote && (
                  <p className="mt-2 text-sm text-neutral-400">Nota: {order.customerNote}</p>
                )}

                <button
                  type="button"
                  disabled={pendingId === order.id}
                  onClick={() => handleAdvance(order)}
                  className="mt-4 h-12 w-full rounded-lg bg-[#3FB950] text-base font-semibold text-[#0A1F0F] disabled:opacity-60"
                >
                  {NEXT_LABEL[order.status]}
                </button>

                {CANCELLABLE_STATUSES.includes(order.status) && (
                  <button
                    type="button"
                    disabled={pendingId === order.id}
                    onClick={() => handleCancel(order)}
                    className="mt-2 w-full text-center text-sm text-neutral-500 underline disabled:opacity-60"
                  >
                    Cancelar pedido
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
