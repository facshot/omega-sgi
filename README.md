# OmegaSGI

SaaS multi-tenant de pedidos por QR para restaurantes. Ver [docs/brief-original.md](docs/brief-original.md) para el brief completo y [docs/decisiones.md](docs/decisiones.md) para decisiones técnicas tomadas sobre la marcha.

## Setup (5 pasos)

1. **Instalá dependencias**: `npm install` (requiere Node 20+).
2. **Tené Docker Desktop corriendo** (Supabase local lo usa para levantar Postgres, Auth, Realtime, Storage).
3. **Levantá Supabase local**: `npx supabase start`. Al terminar imprime `API URL`, `anon key` y `service_role key`.
4. **Copiá las variables de entorno**: `cp .env.example .env.local` y completá `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` con los valores del paso anterior (o corré `npx supabase status` para volver a verlos).
5. **Arrancá la app**: `npm run dev` y abrí [http://localhost:3000](http://localhost:3000).

Supabase Studio (UI local para ver tablas/datos) queda en `http://127.0.0.1:54323`.

## Scripts

- `npm run dev` — servidor de desarrollo.
- `npm run build` / `npm run start` — build y arranque de producción.
- `npm run lint` — ESLint.
- `npm run format` / `npm run format:check` — Prettier.
- `npx supabase stop` — apaga los contenedores locales.
- `npx supabase db reset` — reaplica migraciones + `supabase/seed.sql` desde cero.
- `npx supabase gen types typescript --local > src/types/database.types.ts` — regenerar tipos después de cada cambio de esquema.
- `npx supabase test db --local supabase/tests/database` — corre los tests pgTAP de esquema/RLS/aislamiento.

## Estructura

```
src/app/                     rutas (App Router)
  page.tsx                   landing de OmegaSGI
  [slug]/layout.tsx          resuelve el tenant por slug (404 / suspendido)
  [slug]/                    carta pública del restaurante + carrito
  [slug]/m/[qr_token]/       entrada por QR de mesa (route handler, setea cookie de sesión)
  [slug]/pedido/             estado del pedido, con polling en vivo
  [slug]/cocina/             KDS
  [slug]/admin/              panel del dueño
  super/                     panel super admin
src/lib/data/                DAL server-only (restaurant, menu, table-session, orders)
src/lib/actions/             Server Actions
src/lib/supabase/            clientes de Supabase (browser, server, service role)
src/lib/validations/         schemas de Zod
src/lib/rate-limit.ts        rate limiting básico en memoria (por sesión y por IP)
src/types/database.types.ts  tipos generados desde el esquema de Supabase
supabase/migrations/         migraciones SQL versionadas (fuente de verdad del esquema)
supabase/seed.sql            datos de prueba (2 restaurantes)
supabase/tests/database/     tests pgTAP de esquema, RLS y aislamiento entre tenants
```

## Probar el aislamiento entre tenants a mano

Con Supabase local corriendo (`npx supabase start` + `npx supabase db reset` para tener el seed fresco):

1. Abrí Supabase Studio (`http://127.0.0.1:54323`) → Table Editor, y mirá que `restaurants`, `profiles`, `tables`, `menu_categories`, `menu_items` tienen datos de **La Esquina** y **Demo Bar**.
2. Pedí un token de acceso del owner de La Esquina:
   ```bash
   curl -s -X POST "http://127.0.0.1:54321/auth/v1/token?grant_type=password" \
     -H "apikey: <ANON_KEY de npx supabase status>" -H "Content-Type: application/json" \
     -d '{"email":"owner@laesquina.test","password":"omegasgi123"}'
   ```
3. Con el `access_token` de la respuesta, pedí las mesas (`tables`) — debería devolver únicamente las 8 mesas de La Esquina, nunca las de Demo Bar:
   ```bash
   curl -s "http://127.0.0.1:54321/rest/v1/tables?select=id,restaurant_id" \
     -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <access_token>"
   ```
4. Repetí el mismo `GET /rest/v1/restaurants` pero sin `Authorization` (o con el anon key como bearer) — debe devolver `403`/`42501 permission denied`, nunca datos.
5. Usuarios de prueba (password `omegasgi123` para todos): `admin@omegasgi.test` (super_admin), `owner@laesquina.test` / `cocina@laesquina.test`, `owner@demobar.test` / `cocina@demobar.test`.
6. Para la batería completa (53 asserts: aislamiento cruzado, máquina de estados de pedidos, consistencia de `restaurant_id`, anti-escalado de rol en `profiles`, grants de `service_role`): `npx supabase test db --local supabase/tests/database`.

## Probar el flujo de pedido del comensal a mano

Con Supabase local corriendo y con seed fresco (`npx supabase db reset`) y la app arrancada (`npm run dev`):

1. Buscá el `qr_token` de una mesa de La Esquina (se regenera random en cada `db reset`):
   ```bash
   docker exec supabase_db_proyecto_OmegaSGI psql -U postgres -d postgres \
     -tAc "select qr_token from public.tables where restaurant_id='10000000-0000-0000-0000-000000000000' and number=1;"
   ```
2. Abrí `http://localhost:3000/la-esquina` directo: es la carta de solo lectura (sin carrito), la que se comparte por Instagram.
3. Abrí `http://localhost:3000/la-esquina/m/<qr_token>`: redirige a la carta con "Mesa 1" en el header y aparece la barra de carrito.
4. Agregá un par de productos, abrí el carrito (tocando la barra inferior) y confirmá el pedido — redirige a `/la-esquina/pedido` mostrando "Tu pedido llegó a la cocina 🔥".
5. Simulá que la cocina lo mueve de estado (todavía no hay UI de cocina, es Fase 3) y mirá que la pantalla del comensal se actualiza sola en unos segundos (polling cada 4s):
   ```bash
   docker exec supabase_db_proyecto_OmegaSGI psql -U postgres -d postgres -c \
     "select set_config('app.current_actor','kitchen',true); update public.orders set status='preparing' where status='pending';"
   ```
6. Para ver el bloqueo de tenant suspendido: `update public.restaurants set status='suspended' where slug='demo-bar';` y visitá `/demo-bar` — debería mostrar la pantalla de "servicio pausado" en vez de la carta (¡acordate de volver a poner `status='trial'` después!).

## Estado del proyecto

Construcción por fases con checkpoint obligatorio entre cada una (ver [docs/decisiones.md](docs/decisiones.md)). **Fase 0 — Fundaciones: completa. Fase 1 — Esquema + RLS + tests de aislamiento: completa. Fase 2 — Carta del cliente + flujo de pedido: completa.** Esperando OK para arrancar la **Fase 3 — KDS con Realtime**.
