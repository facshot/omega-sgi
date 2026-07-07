-- Aislamiento entre tenants: la prioridad de seguridad #1 del proyecto.
-- Corre contra los datos de supabase/seed.sql (La Esquina / Demo Bar).
--
-- Simula lo que hace PostgREST por cada request: `set local role authenticated`
-- + `request.jwt.claims` con el `sub` del usuario logueado. auth.uid() lee ese
-- claim (ver auth.uid() -> current_setting('request.jwt.claims')->>'sub').

create extension if not exists pgtap;

begin;
select no_plan();

-- Fixtures: una mesa abierta + un pedido por tenant, para poder probar
-- aislamiento tambien en table_sessions/orders (el seed no trae pedidos).
insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000001', id, restaurant_id
from public.tables where restaurant_id = '10000000-0000-0000-0000-000000000000' and number = 1;

insert into public.table_sessions (id, table_id, restaurant_id)
select '30000000-0000-0000-0000-000000000002', id, restaurant_id
from public.tables where restaurant_id = '20000000-0000-0000-0000-000000000000' and number = 1;

insert into public.orders (id, restaurant_id, table_session_id) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------------
-- La Esquina owner: ve lo suyo, no ve nada de Demo Bar.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000a1')::text, true);
set local role authenticated;

select is(
  (select count(*)::int from public.restaurants),
  1,
  'La Esquina owner solo ve 1 restaurant (el suyo)'
);
select is(
  (select count(*)::int from public.tables),
  8,
  'La Esquina owner solo ve sus 8 mesas'
);
select is(
  (select count(*)::int from public.tables where restaurant_id = '20000000-0000-0000-0000-000000000000'),
  0,
  'La Esquina owner no ve mesas de Demo Bar (filtrado silencioso por RLS)'
);
select is(
  (select count(*)::int from public.menu_items),
  15,
  'La Esquina owner solo ve sus 15 productos de menu'
);
select is(
  (select count(*)::int from public.orders),
  1,
  'La Esquina owner solo ve su propio pedido'
);
select is(
  (select count(*)::int from public.profiles),
  1,
  'La Esquina owner solo ve su propio profile (sin visibilidad de staff, ver decisiones.md)'
);

-- Intento de INSERT cruzado: crear una mesa para Demo Bar como owner de La Esquina.
select throws_ok(
  $$insert into public.tables (restaurant_id, number) values ('20000000-0000-0000-0000-000000000000', 99)$$,
  '42501',
  null,
  'La Esquina owner no puede insertar una mesa para Demo Bar (RLS with check)'
);

-- Intento de UPDATE cruzado: pisar el pedido de Demo Bar.
update public.orders set customer_note = 'hackeado' where id = '40000000-0000-0000-0000-000000000002';

reset role;
select is(
  (select customer_note from public.orders where id = '40000000-0000-0000-0000-000000000002'),
  null,
  'El UPDATE cruzado de La Esquina sobre el pedido de Demo Bar no afecto ninguna fila'
);

-- ---------------------------------------------------------------------
-- Demo Bar kitchen: mismo chequeo desde el otro lado y desde otro rol.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', '20000000-0000-0000-0000-0000000000a2')::text, true);
set local role authenticated;

select is(
  (select count(*)::int from public.menu_items where restaurant_id = '10000000-0000-0000-0000-000000000000'),
  0,
  'Demo Bar kitchen no ve productos de menu de La Esquina'
);
select is(
  (select count(*)::int from public.orders where restaurant_id = '10000000-0000-0000-0000-000000000000'),
  0,
  'Demo Bar kitchen no ve pedidos de La Esquina'
);

-- kitchen no es owner: no puede escribir mesas ni siquiera de su propio restaurant.
select throws_ok(
  $$insert into public.tables (restaurant_id, number) values ('20000000-0000-0000-0000-000000000000', 98)$$,
  '42501',
  null,
  'Demo Bar kitchen no puede insertar mesas (solo owner puede escribir tables)'
);

-- kitchen si puede actualizar el estado de un pedido de su propio restaurant.
select set_config('app.current_actor', 'kitchen', true);
update public.orders set status = 'preparing' where id = '40000000-0000-0000-0000-000000000002';
reset role;
select is(
  (select status from public.orders where id = '40000000-0000-0000-0000-000000000002'),
  'preparing',
  'Demo Bar kitchen puede mover el pedido de su propio restaurant a preparing'
);

-- ---------------------------------------------------------------------
-- super_admin: ve y puede tocar todo, en ambos tenants.
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-000000000001')::text, true);
set local role authenticated;

select is(
  (select count(*)::int from public.restaurants),
  2,
  'super_admin ve los 2 restaurantes'
);
select is(
  (select count(*)::int from public.tables),
  16,
  'super_admin ve las 16 mesas de ambos tenants'
);
select is(
  (select count(*)::int from public.orders),
  2,
  'super_admin ve los pedidos de ambos tenants'
);
select lives_ok(
  $$update public.restaurants set status = 'suspended' where slug = 'demo-bar'$$,
  'super_admin puede actualizar cualquier restaurant'
);

reset role;

-- ---------------------------------------------------------------------
-- anon: sin grants en absoluto, ni siquiera llega a evaluarse RLS.
-- ---------------------------------------------------------------------
set local role anon;
select throws_ok(
  $$select * from public.restaurants$$,
  '42501',
  null,
  'anon no tiene ningun grant sobre restaurants'
);
select throws_ok(
  $$select * from public.orders$$,
  '42501',
  null,
  'anon no tiene ningun grant sobre orders'
);
reset role;

select * from finish();
rollback;
