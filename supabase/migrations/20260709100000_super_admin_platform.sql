-- Fase 5 (panel super admin): alta transaccional de tenants y metricas
-- globales de la plataforma.

-- create_tenant ---------------------------------------------------------
-- El alta de un restaurante toca dos sistemas que no comparten transaccion:
-- el usuario de auth.users (creado por la Server Action via Admin API, unico
-- lugar donde eso es posible) y las filas de dominio (restaurants/profiles/
-- tables). Esta RPC agrupa la parte de dominio en una sola transaccion
-- -- restaurant + profile del owner + N mesas -- una vez que el owner ya
-- existe en auth.users; si esta RPC falla, la Server Action que la llama
-- hace rollback manual borrando el auth user recien creado (ver
-- src/lib/actions/tenants.ts).
create function public.create_tenant(
  p_slug text,
  p_name text,
  p_description text,
  p_accent_color text,
  p_plan text,
  p_trial_days integer,
  p_owner_user_id uuid,
  p_owner_display_name text,
  p_table_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_restaurant_id uuid;
  v_status text;
  v_trial_ends_at timestamptz;
  v_table_number integer;
begin
  if not private.is_super_admin() then
    raise exception 'Solo super_admin puede dar de alta restaurantes';
  end if;

  if p_trial_days > 0 then
    v_status := 'trial';
    v_trial_ends_at := now() + (p_trial_days || ' days')::interval;
  else
    v_status := 'active';
    v_trial_ends_at := null;
  end if;

  insert into public.restaurants (slug, name, description, accent_color, status, plan, trial_ends_at)
  values (p_slug, p_name, nullif(p_description, ''), p_accent_color, v_status, p_plan, v_trial_ends_at)
  returning id into v_restaurant_id;

  insert into public.profiles (id, restaurant_id, role, display_name)
  values (p_owner_user_id, v_restaurant_id, 'owner', p_owner_display_name);

  for v_table_number in 1..p_table_count loop
    insert into public.tables (restaurant_id, number) values (v_restaurant_id, v_table_number);
  end loop;

  return jsonb_build_object('id', v_restaurant_id, 'slug', p_slug);
end;
$$;

comment on function public.create_tenant is
  'Alta transaccional de un tenant (restaurant + profile del owner + N mesas). El auth.users del owner se crea antes, fuera de esta funcion, via Admin API.';

grant execute on function public.create_tenant(text, text, text, text, text, integer, uuid, text, integer) to authenticated;

-- get_platform_metrics ---------------------------------------------------
-- MRR estimado: no hay pasarela de pago todavia (fuera de alcance de fase
-- 5 por brief), asi que se usa un precio de referencia fijo por plan en vez
-- de un campo editable -- ajustar estas dos constantes cuando exista
-- pricing real. Valores en centavos, mismo formato que menu_items.price.
create function public.get_platform_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenants_active bigint;
  v_tenants_trial bigint;
  v_tenants_suspended bigint;
  v_total_orders bigint;
  v_mrr bigint;
  c_price_base constant bigint := 1500000; -- $15.000 ARS/mes, placeholder
  c_price_full constant bigint := 3000000; -- $30.000 ARS/mes, placeholder
begin
  if not private.is_super_admin() then
    raise exception 'Solo super_admin puede ver metricas globales';
  end if;

  select
    count(*) filter (where status = 'active'),
    count(*) filter (where status = 'trial'),
    count(*) filter (where status = 'suspended'),
    coalesce(sum(case when status = 'active' and plan = 'base' then c_price_base
                       when status = 'active' and plan = 'full' then c_price_full
                       else 0 end), 0)
  into v_tenants_active, v_tenants_trial, v_tenants_suspended, v_mrr
  from restaurants;

  select count(*) into v_total_orders from orders where status <> 'cancelled';

  return jsonb_build_object(
    'tenantsActive', v_tenants_active,
    'tenantsTrial', v_tenants_trial,
    'tenantsSuspended', v_tenants_suspended,
    'totalOrders', v_total_orders,
    'mrrEstimate', v_mrr
  );
end;
$$;

comment on function public.get_platform_metrics is
  'Metricas globales del panel super admin: tenants por estado, pedidos totales, MRR estimado con precio de referencia por plan.';

grant execute on function public.get_platform_metrics() to authenticated;
