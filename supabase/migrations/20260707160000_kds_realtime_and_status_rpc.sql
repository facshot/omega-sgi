-- Fase 3 (KDS): expone orders/order_items a Supabase Realtime, y da a
-- kitchen/owner una forma de transicionar el estado de un pedido que deja
-- el actor correcto en order_events (ver private.enforce_order_status_transition,
-- fase 1). RLS ya permite a is_staff_of() hacer UPDATE de orders (fase 1), pero
-- un UPDATE plano desde el cliente no puede setear `app.current_actor` --cada
-- request de PostgREST es su propia transaccion-- asi que sin esta funcion
-- toda transicion quedaria logueada como actor 'system' y cancelar fallaria
-- siempre (el trigger exige actor kitchen/owner para cancelled).

alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;

create function public.advance_order_status(p_order_id uuid, p_new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_restaurant_id uuid;
begin
  v_role := private.current_role();
  v_restaurant_id := private.current_restaurant_id();

  if v_role not in ('kitchen', 'owner') then
    raise exception 'Solo kitchen u owner pueden cambiar el estado de un pedido';
  end if;

  perform set_config('app.current_actor', v_role, true);

  update orders
  set status = p_new_status
  where id = p_order_id and restaurant_id = v_restaurant_id;

  if not found then
    raise exception 'Pedido no encontrado para este restaurante';
  end if;
end;
$$;

comment on function public.advance_order_status is
  'Unica via de kitchen/owner para mover orders.status: valida su rol/tenant y deja el actor correcto para el trigger de fase 1, en la misma transaccion.';

grant execute on function public.advance_order_status(uuid, text) to authenticated;
