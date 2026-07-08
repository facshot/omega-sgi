-- advance_order_status(): la unica via que usa el KDS (fase 3) para mover
-- orders.status. A diferencia de un UPDATE plano, valida rol/tenant del
-- caller y setea `app.current_actor` en la misma transaccion (ver migracion
-- 20260707160000). Corre como PostgREST lo haria: `set local role
-- authenticated` + `request.jwt.claims`.

create extension if not exists pgtap;

begin;
select no_plan();

insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000004', id, restaurant_id
from public.tables where restaurant_id = '10000000-0000-0000-0000-000000000000' and number = 3;

insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000005', id, restaurant_id
from public.tables where restaurant_id = '20000000-0000-0000-0000-000000000000' and number = 3;

insert into public.orders (id, restaurant_id, table_session_id) values
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000004'),
  ('40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000005');

-- La Esquina kitchen mueve su propio pedido: pending -> preparing, con actor
-- correcto en order_events (no 'system').
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000a2')::text, true);
set local role authenticated;
select lives_ok(
  $$select public.advance_order_status('40000000-0000-0000-0000-000000000004', 'preparing')$$,
  'La Esquina kitchen puede avanzar su propio pedido'
);
reset role;
select is(
  (select status from public.orders where id = '40000000-0000-0000-0000-000000000004'),
  'preparing',
  'El pedido quedo en preparing'
);
select is(
  (select actor from public.order_events
   where order_id = '40000000-0000-0000-0000-000000000004' and to_status = 'preparing'),
  'kitchen',
  'advance_order_status deja actor=kitchen (no system) en order_events'
);

-- kitchen tambien puede cancelar (el trigger de fase 1 exige actor kitchen/owner).
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000a2')::text, true);
set local role authenticated;
select lives_ok(
  $$select public.advance_order_status('40000000-0000-0000-0000-000000000004', 'cancelled')$$,
  'kitchen puede cancelar via advance_order_status'
);
reset role;

-- Demo Bar owner mueve el pedido de su propio restaurant: confirma que el
-- RPC tambien funciona para el rol owner, no solo kitchen.
select set_config('request.jwt.claims', json_build_object('sub', '20000000-0000-0000-0000-0000000000a1')::text, true);
set local role authenticated;
select lives_ok(
  $$select public.advance_order_status('40000000-0000-0000-0000-000000000005', 'preparing')$$,
  'Demo Bar owner puede avanzar su propio pedido'
);
reset role;

-- Demo Bar kitchen no puede tocar el pedido de La Esquina: el RPC filtra por
-- su propio restaurant_id, asi que no encuentra la fila (not found propio de
-- la funcion, no un 42501 de RLS -- la funcion es security definer).
select set_config('request.jwt.claims', json_build_object('sub', '20000000-0000-0000-0000-0000000000a2')::text, true);
set local role authenticated;
select throws_ok(
  $$select public.advance_order_status('40000000-0000-0000-0000-000000000004', 'ready')$$,
  'P0001',
  'Pedido no encontrado para este restaurante',
  'Demo Bar kitchen no puede avanzar un pedido de La Esquina'
);
reset role;

-- super_admin no es kitchen ni owner: el RPC lo rechaza aunque tenga acceso
-- de lectura/escritura amplio via RLS en otras tablas.
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-000000000001')::text, true);
set local role authenticated;
select throws_ok(
  $$select public.advance_order_status('40000000-0000-0000-0000-000000000005', 'ready')$$,
  'P0001',
  'Solo kitchen u owner pueden cambiar el estado de un pedido',
  'super_admin no puede usar advance_order_status (KDS es solo kitchen/owner)'
);
reset role;

select * from finish();
rollback;
