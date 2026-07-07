-- Seed de datos de prueba. Se ejecuta automáticamente con `supabase db reset`
-- (o `supabase start` en el primer arranque) después de aplicar las migraciones.
--
-- Dos tenants ("La Esquina" y "Demo Bar") con sus mesas, menú, y un usuario de
-- cada rol. Password de todos los usuarios de prueba: "omegasgi123" (solo dev
-- local, nunca usar en producción).
--
-- Corre como superusuario (postgres), así que estos inserts bypasean RLS igual
-- que lo haría el service role de la app.

-- Usuarios de auth: super_admin + owner/kitchen de cada restaurante --------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin@omegasgi.test', crypt('omegasgi123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'owner@laesquina.test', crypt('omegasgi123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated', 'cocina@laesquina.test', crypt('omegasgi123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '20000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'owner@demobar.test', crypt('omegasgi123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '20000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated', 'cocina@demobar.test', crypt('omegasgi123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

insert into auth.identities (
  provider_id, user_id, identity_data, provider, created_at, updated_at
) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '{"sub":"00000000-0000-0000-0000-000000000001","email":"admin@omegasgi.test","email_verified":true}', 'email', now(), now()),
  ('10000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', '{"sub":"10000000-0000-0000-0000-0000000000a1","email":"owner@laesquina.test","email_verified":true}', 'email', now(), now()),
  ('10000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-0000000000a2', '{"sub":"10000000-0000-0000-0000-0000000000a2","email":"cocina@laesquina.test","email_verified":true}', 'email', now(), now()),
  ('20000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', '{"sub":"20000000-0000-0000-0000-0000000000a1","email":"owner@demobar.test","email_verified":true}', 'email', now(), now()),
  ('20000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000a2', '{"sub":"20000000-0000-0000-0000-0000000000a2","email":"cocina@demobar.test","email_verified":true}', 'email', now(), now());

-- Restaurants ---------------------------------------------------------------

insert into public.restaurants (id, slug, name, description, accent_color, status, plan, trial_ends_at) values
  ('10000000-0000-0000-0000-000000000000', 'la-esquina', 'La Esquina', 'Parrilla y bar de barrio, de toda la vida.', '#D85A30', 'active', 'full', null),
  ('20000000-0000-0000-0000-000000000000', 'demo-bar', 'Demo Bar', 'Bar de tragos y picadas para la noche.', '#3A7DD8', 'trial', 'base', now() + interval '14 days');

-- Profiles --------------------------------------------------------------

insert into public.profiles (id, restaurant_id, role, display_name) values
  ('00000000-0000-0000-0000-000000000001', null, 'super_admin', 'Facu (super admin)'),
  ('10000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000000', 'owner', 'Dueño La Esquina'),
  ('10000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000000', 'kitchen', 'Cocina La Esquina'),
  ('20000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-000000000000', 'owner', 'Dueño Demo Bar'),
  ('20000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-000000000000', 'kitchen', 'Cocina Demo Bar');

-- Tables (mesas) --------------------------------------------------------

insert into public.tables (restaurant_id, number)
select '10000000-0000-0000-0000-000000000000', n from generate_series(1, 8) as n;

insert into public.tables (restaurant_id, number)
select '20000000-0000-0000-0000-000000000000', n from generate_series(1, 8) as n;

-- Menu: La Esquina --------------------------------------------------------

insert into public.menu_categories (id, restaurant_id, name, sort_order) values
  ('11000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000000', 'Entradas', 1),
  ('11000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', 'Parrilla', 2),
  ('11000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000000', 'Pastas', 3),
  ('11000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000000', 'Bebidas', 4),
  ('11000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000000', 'Postres', 5);

insert into public.menu_items (restaurant_id, category_id, name, description, price, sort_order) values
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000001', 'Empanadas de carne (x3)', 'Cortadas a cuchillo, al horno.', 350000, 1),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000001', 'Provoleta', 'Con orégano y ají molido.', 620000, 2),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000001', 'Papas fritas', 'Porción para compartir.', 480000, 3),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000002', 'Bife de chorizo', 'Con guarnición a elección.', 1250000, 1),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000002', 'Milanesa napolitana', 'Con papas fritas.', 1100000, 2),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000002', 'Pollo al espiedo', 'Medio pollo con ensalada.', 980000, 3),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000002', 'Choripán', 'Chorizo casero, pan y chimichurri.', 520000, 4),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000003', 'Ñoquis con salsa fileto', 'Caseros, del día.', 850000, 1),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000003', 'Ravioles de ricota', 'Con salsa a elección.', 920000, 2),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000004', 'Coca-Cola 500ml', null, 220000, 1),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000004', 'Agua mineral', null, 180000, 2),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000004', 'Cerveza IPA', 'Pinta 500ml.', 350000, 3),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000004', 'Vino de la casa (copa)', null, 320000, 4),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000005', 'Flan casero', 'Con dulce de leche y crema.', 380000, 1),
  ('10000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000005', 'Helado 2 bochas', null, 320000, 2);

-- Menu: Demo Bar ----------------------------------------------------------

insert into public.menu_categories (id, restaurant_id, name, sort_order) values
  ('21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000000', 'Picadas', 1),
  ('21000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000000', 'Hamburguesas', 2),
  ('21000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000000', 'Tragos', 3),
  ('21000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000000', 'Cervezas', 4),
  ('21000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000000', 'Sin alcohol', 5);

insert into public.menu_items (restaurant_id, category_id, name, description, price, sort_order) values
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000001', 'Picada para 2', 'Fiambres, quesos y aceitunas.', 980000, 1),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000001', 'Papas bravas', 'Con alioli picante.', 520000, 2),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000001', 'Nachos con cheddar', null, 650000, 3),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000002', 'Burger clásica', 'Carne, cheddar, lechuga y tomate.', 780000, 1),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000002', 'Burger bacon & cheddar', null, 920000, 2),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000002', 'Burger veggie', 'Medallón de garbanzos.', 800000, 3),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000003', 'Fernet con coca (jarra)', null, 850000, 1),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000003', 'Gin tonic', null, 620000, 2),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000003', 'Aperol spritz', null, 680000, 3),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000004', 'Pinta IPA', null, 420000, 1),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000004', 'Pinta rubia', null, 380000, 2),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000004', 'Porrón', null, 250000, 3),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000005', 'Limonada', 'Con menta y jengibre.', 280000, 1),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000005', 'Agua saborizada', null, 220000, 2),
  ('20000000-0000-0000-0000-000000000000', '21000000-0000-0000-0000-000000000005', 'Coca-Cola', null, 220000, 3);
