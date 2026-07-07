-- Atomically creates an order + its items from a table session token.
-- Called exclusively by the service role from the createOrder Server Action
-- (see src/lib/actions/orders.ts) — no grants to anon/authenticated below, so
-- it is unreachable from the Data API by anyone else. Price/name snapshots
-- and availability are resolved here, server-side, never trusting the client.

create function public.create_order(
  p_session_token text,
  p_items jsonb,
  p_customer_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_order_id uuid;
  v_item jsonb;
  v_menu_item record;
  v_quantity int;
begin
  select id, restaurant_id into v_session
  from table_sessions
  where session_token = p_session_token and status = 'open';

  if not found then
    raise exception 'Sesion de mesa invalida o cerrada';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no puede estar vacio';
  end if;

  insert into orders (restaurant_id, table_session_id, customer_note)
  values (v_session.restaurant_id, v_session.id, nullif(p_customer_note, ''))
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::int;
    if v_quantity is null or v_quantity < 1 or v_quantity > 50 then
      raise exception 'Cantidad invalida';
    end if;

    select id, name, price, is_available into v_menu_item
    from menu_items
    where id = (v_item ->> 'menu_item_id')::uuid
      and restaurant_id = v_session.restaurant_id;

    if not found then
      raise exception 'Producto invalido';
    end if;
    if not v_menu_item.is_available then
      raise exception '% ya no esta disponible', v_menu_item.name;
    end if;

    insert into order_items (
      order_id, restaurant_id, menu_item_id, item_name_snapshot, price_snapshot, quantity, note
    )
    values (
      v_order_id,
      v_session.restaurant_id,
      v_menu_item.id,
      v_menu_item.name,
      v_menu_item.price,
      v_quantity,
      nullif(v_item ->> 'note', '')
    );
  end loop;

  return v_order_id;
end;
$$;
