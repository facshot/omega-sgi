-- Fase 4 (panel del dueño): branding editable por owner, bucket de Storage
-- para fotos de menú/marca, y una RPC de métricas agregadas.

-- restaurants: owner puede actualizar branding -----------------------------
-- Fase 1 dejó el UPDATE de restaurants exclusivo de super_admin (nota en
-- decisiones.md). Ahora el owner necesita poder tocar logo/portada/color,
-- pero nunca slug/status/plan/trial_ends_at (eso sigue siendo resorte de
-- super_admin desde /super). RLS por sí sola no puede restringir columnas de
-- un UPDATE, así que el trigger (mismo patrón que
-- private.enforce_profile_self_update de fase 1) es lo que de verdad lo
-- impide.

drop policy restaurants_update on public.restaurants;

create policy restaurants_update on public.restaurants
  for update to authenticated
  using (private.is_super_admin() or private.is_owner_of(id))
  with check (private.is_super_admin() or private.is_owner_of(id));

create function private.enforce_restaurant_owner_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.is_super_admin()
    and (
      new.slug <> old.slug
      or new.status <> old.status
      or new.plan <> old.plan
      or new.trial_ends_at is distinct from old.trial_ends_at
    )
  then
    raise exception 'Solo super_admin puede cambiar slug/status/plan/trial_ends_at';
  end if;
  return new;
end;
$$;

create trigger restaurants_enforce_owner_update
  before update on public.restaurants
  for each row execute function private.enforce_restaurant_owner_update();

-- Storage: bucket público para fotos de menú y de marca ---------------------
-- Un solo bucket con paths por restaurant_id (primer segmento) en vez de un
-- bucket por tipo de asset: simplifica las policies (una sola regla de
-- "el primer segmento del path tiene que ser tu restaurant_id") y no hay
-- necesidad real de aislarlos más para el volumen de este proyecto. Público
-- porque las fotos se sirven en la carta sin sesión (comensal anónimo).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'restaurant-assets',
  'restaurant-assets',
  true,
  10485760, -- 10MiB: ya vienen resizeadas/comprimidas por sharp antes de subir
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

-- select no necesita policy: un bucket público sirve objetos por URL directa
-- sin pasar por RLS. insert/update/delete sí, acotado al owner del
-- restaurant_id que es el primer segmento del path
-- ({restaurant_id}/branding/... o {restaurant_id}/menu/...).
create policy restaurant_assets_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'restaurant-assets'
    and private.is_owner_of((storage.foldername(name))[1]::uuid)
  );

create policy restaurant_assets_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'restaurant-assets'
    and private.is_owner_of((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'restaurant-assets'
    and private.is_owner_of((storage.foldername(name))[1]::uuid)
  );

create policy restaurant_assets_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'restaurant-assets'
    and private.is_owner_of((storage.foldername(name))[1]::uuid)
  );

-- Métricas del panel del dueño ----------------------------------------------
-- security definer + chequeo explícito de rol/tenant adentro (mismo patrón
-- que advance_order_status de fase 3): así una sola RPC puede agregar sobre
-- orders/order_items sin que el owner necesite permisos de agregación
-- especiales, y sigue sin poder ver métricas de otro restaurant.
--
-- revenue/avg_ticket: solo pedidos 'delivered' (ventas efectivamente
-- completadas). order_count: cualquier pedido no cancelado (volumen real de
-- pedidos recibidos, sin exigir que ya se hayan entregado).
create function public.get_owner_metrics(p_restaurant_id uuid, p_since timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_revenue bigint;
  v_delivered_count bigint;
  v_order_count bigint;
  v_top_products jsonb;
begin
  if not (private.is_owner_of(p_restaurant_id) or private.is_super_admin()) then
    raise exception 'Solo el owner de este restaurant puede ver sus métricas';
  end if;

  select
    coalesce(sum(oi.price_snapshot * oi.quantity), 0),
    count(distinct o.id)
  into v_revenue, v_delivered_count
  from orders o
  join order_items oi on oi.order_id = o.id
  where o.restaurant_id = p_restaurant_id
    and o.status = 'delivered'
    and o.created_at >= p_since;

  select count(*)
  into v_order_count
  from orders o
  where o.restaurant_id = p_restaurant_id
    and o.status <> 'cancelled'
    and o.created_at >= p_since;

  select coalesce(jsonb_agg(top), '[]'::jsonb)
  into v_top_products
  from (
    select oi.item_name_snapshot as name, sum(oi.quantity) as quantity
    from orders o
    join order_items oi on oi.order_id = o.id
    where o.restaurant_id = p_restaurant_id
      and o.status = 'delivered'
      and o.created_at >= p_since
    group by oi.item_name_snapshot
    order by sum(oi.quantity) desc
    limit 5
  ) top;

  return jsonb_build_object(
    'revenue', v_revenue,
    'orderCount', v_order_count,
    'avgTicket', case when v_delivered_count > 0 then round(v_revenue::numeric / v_delivered_count) else 0 end,
    'topProducts', v_top_products
  );
end;
$$;

comment on function public.get_owner_metrics is
  'Métricas agregadas del dashboard del owner (facturación/pedidos/ticket promedio/top 5), validando tenant adentro.';

grant execute on function public.get_owner_metrics(uuid, timestamptz) to authenticated;
