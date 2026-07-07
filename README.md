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
  [slug]/                    carta pública del restaurante
  [slug]/m/[qr_token]/       entrada por QR de mesa
  [slug]/cocina/             KDS
  [slug]/admin/              panel del dueño
  super/                     panel super admin
src/lib/supabase/            clientes de Supabase (browser, server, service role)
src/lib/validations/         schemas de Zod
src/lib/actions/             Server Actions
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
6. Para la batería completa (35 asserts: aislamiento cruzado, máquina de estados de pedidos, consistencia de `restaurant_id`, anti-escalado de rol en `profiles`): `npx supabase test db --local supabase/tests/database`.

## Estado del proyecto

Construcción por fases con checkpoint obligatorio entre cada una (ver [docs/decisiones.md](docs/decisiones.md)). **Fase 0 — Fundaciones: completa. Fase 1 — Esquema + RLS + tests de aislamiento: completa.** Esperando OK para arrancar la **Fase 2 — Carta del cliente + flujo de pedido**.
