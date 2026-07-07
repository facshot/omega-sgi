-- Maquina de estados de pedidos: pending -> preparing -> ready -> delivered,
-- cancelled solo desde pending/preparing y solo por kitchen/owner.
-- Corre como postgres (superusuario) para aislar la logica del trigger de RLS,
-- que ya se prueba en tenant_isolation.test.sql.

create extension if not exists pgtap;

begin;
select no_plan();

insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000003', id, restaurant_id
from public.tables where restaurant_id = '10000000-0000-0000-0000-000000000000' and number = 2;

insert into public.orders (id, restaurant_id, table_session_id)
values ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000003');

-- El INSERT ya deja un order_event inicial (null -> pending, actor customer por default).
select is(
  (select count(*)::int from public.order_events where order_id = '40000000-0000-0000-0000-000000000003'),
  1,
  'Crear un pedido genera un order_event inicial'
);
select is(
  (select actor from public.order_events where order_id = '40000000-0000-0000-0000-000000000003'),
  'customer',
  'El actor del evento inicial es customer por default'
);

-- Transicion valida: pending -> preparing.
select set_config('app.current_actor', 'kitchen', true);
update public.orders set status = 'preparing' where id = '40000000-0000-0000-0000-000000000003';
select is(
  (select status from public.orders where id = '40000000-0000-0000-0000-000000000003'),
  'preparing',
  'pending -> preparing es una transicion valida'
);
select is(
  (select count(*)::int from public.order_events where order_id = '40000000-0000-0000-0000-000000000003'),
  2,
  'La transicion valida agrega un segundo order_event'
);

-- Transicion invalida: preparing -> delivered (salteando ready).
select throws_ok(
  $$update public.orders set status = 'delivered' where id = '40000000-0000-0000-0000-000000000003'$$,
  'P0001',
  null,
  'preparing -> delivered no es una transicion valida (hay que pasar por ready)'
);

-- Cancelar sin actor kitchen/owner: prohibido.
select set_config('app.current_actor', 'customer', true);
select throws_ok(
  $$update public.orders set status = 'cancelled' where id = '40000000-0000-0000-0000-000000000003'$$,
  'P0001',
  null,
  'El actor customer no puede cancelar un pedido'
);

-- Cancelar con actor kitchen desde preparing: permitido.
select set_config('app.current_actor', 'kitchen', true);
select lives_ok(
  $$update public.orders set status = 'cancelled' where id = '40000000-0000-0000-0000-000000000003'$$,
  'kitchen puede cancelar un pedido en preparing'
);

-- cancelled es terminal.
select throws_ok(
  $$update public.orders set status = 'preparing' where id = '40000000-0000-0000-0000-000000000003'$$,
  'P0001',
  null,
  'cancelled es un estado terminal, no admite mas transiciones'
);

-- Actualizar una columna que no es status no dispara el trigger ni loguea evento.
select is(
  (select count(*)::int from public.order_events where order_id = '40000000-0000-0000-0000-000000000003'),
  3,
  'Van 3 order_events acumulados hasta aca (creacion + preparing + cancelled)'
);
update public.orders set customer_note = 'sin cubiertos' where id = '40000000-0000-0000-0000-000000000003';
select is(
  (select count(*)::int from public.order_events where order_id = '40000000-0000-0000-0000-000000000003'),
  3,
  'Editar customer_note no agrega un order_event'
);

select * from finish();
rollback;
