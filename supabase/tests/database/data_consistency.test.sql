-- Triggers de consistencia de restaurant_id denormalizado y de auto-escalado
-- de rol en profiles. Estas son la segunda linea de defensa del aislamiento
-- de tenants (la primera es RLS, probada en tenant_isolation.test.sql):
-- incluso corriendo como postgres (que bypasea RLS), un restaurant_id
-- inconsistente con su fila padre debe ser rechazado.

create extension if not exists pgtap;

begin;
select no_plan();

-- menu_items.restaurant_id debe coincidir con el de su menu_categories.
select throws_ok(
  $$insert into public.menu_items (restaurant_id, category_id, name, price)
    values ('20000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000001', 'Producto mal ubicado', 100000)$$,
  'P0001',
  null,
  'menu_items con restaurant_id distinto al de su categoria es rechazado'
);

-- table_sessions.restaurant_id debe coincidir con el de su table.
select throws_ok(
  $$insert into public.table_sessions (table_id, restaurant_id)
    select id, '20000000-0000-0000-0000-000000000000' from public.tables
    where restaurant_id = '10000000-0000-0000-0000-000000000000' and number = 3$$,
  'P0001',
  null,
  'table_sessions con restaurant_id distinto al de su table es rechazado'
);

-- orders.restaurant_id debe coincidir con el de su table_session.
insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000004', id, restaurant_id
from public.tables where restaurant_id = '10000000-0000-0000-0000-000000000000' and number = 4;

select throws_ok(
  $$insert into public.orders (restaurant_id, table_session_id)
    values ('20000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000004')$$,
  'P0001',
  null,
  'orders con restaurant_id distinto al de su table_session es rechazado'
);

-- restaurant_id es inmutable una vez creada la fila.
insert into public.orders (id, restaurant_id, table_session_id)
values ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000004');

select throws_ok(
  $$update public.orders set restaurant_id = '20000000-0000-0000-0000-000000000000' where id = '40000000-0000-0000-0000-000000000005'$$,
  'P0001',
  null,
  'no se puede reasignar un pedido existente a otro restaurant'
);

-- profiles: un usuario no-super_admin no puede auto-escalar su rol ni cambiar
-- de restaurant, pero si puede cambiar su display_name.
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000a1')::text, true);
set local role authenticated;

select throws_ok(
  $$update public.profiles set role = 'super_admin' where id = '10000000-0000-0000-0000-0000000000a1'$$,
  'P0001',
  null,
  'un owner no puede auto-asignarse el rol super_admin'
);
select throws_ok(
  $$update public.profiles set restaurant_id = '20000000-0000-0000-0000-000000000000' where id = '10000000-0000-0000-0000-0000000000a1'$$,
  'P0001',
  null,
  'un owner no puede reasignarse a otro restaurant'
);
select lives_ok(
  $$update public.profiles set display_name = 'Nuevo nombre' where id = '10000000-0000-0000-0000-0000000000a1'$$,
  'un owner si puede cambiar su propio display_name'
);

reset role;

select * from finish();
rollback;
