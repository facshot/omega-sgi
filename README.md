# OmegaSGI

SaaS multi-tenant de pedidos por QR para restaurantes. Ver [docs/brief-original.md](docs/brief-original.md) para el brief completo, [docs/decisiones.md](docs/decisiones.md) para decisiones técnicas tomadas sobre la marcha, [docs/deploy.md](docs/deploy.md) para el checklist de deploy a Railway/Supabase cloud, y [docs/runbook-alta-cliente.md](docs/runbook-alta-cliente.md) para el runbook de alta de un restaurante nuevo.

## Setup (5 pasos)

1. **Instalá dependencias**: `npm install` (requiere Node 20+).
2. **Tené Docker Desktop corriendo** (Supabase local lo usa para levantar Postgres, Auth, Realtime, Storage).
3. **Levantá Supabase local**: `npx supabase start`. Al terminar imprime `API URL`, `anon key` y `service_role key`.
4. **Copiá las variables de entorno**: `cp .env.example .env.local` y completá `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` con los valores del paso anterior (o corré `npx supabase status` para volver a verlos).
5. **Arrancá la app**: `npm run dev` y abrí [http://localhost:3000](http://localhost:3000).

Supabase Studio (UI local para ver tablas/datos) queda en `http://127.0.0.1:45323`.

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
  [slug]/login/              login de staff (kitchen/owner)
  [slug]/cocina/             KDS, con Supabase Realtime
  [slug]/admin/              panel del dueño
  super/                     panel super admin
src/lib/data/                DAL server-only (restaurant, menu, table-session, orders, staff, kds)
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

1. Abrí Supabase Studio (`http://127.0.0.1:45323`) → Table Editor, y mirá que `restaurants`, `profiles`, `tables`, `menu_categories`, `menu_items` tienen datos de **La Esquina** y **Demo Bar**.
2. Pedí un token de acceso del owner de La Esquina:
   ```bash
   curl -s -X POST "http://127.0.0.1:45321/auth/v1/token?grant_type=password" \
     -H "apikey: <ANON_KEY de npx supabase status>" -H "Content-Type: application/json" \
     -d '{"email":"owner@laesquina.test","password":"omegasgi123"}'
   ```
3. Con el `access_token` de la respuesta, pedí las mesas (`tables`) — debería devolver únicamente las 8 mesas de La Esquina, nunca las de Demo Bar:
   ```bash
   curl -s "http://127.0.0.1:45321/rest/v1/tables?select=id,restaurant_id" \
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
5. Movelo de estado desde el KDS real (ver siguiente sección) y mirá que la pantalla del comensal se actualiza sola en unos segundos (polling cada 4s) sin recargar.
6. Para ver el bloqueo de tenant suspendido: `update public.restaurants set status='suspended' where slug='demo-bar';` y visitá `/demo-bar` — debería mostrar la pantalla de "servicio pausado" en vez de la carta (¡acordate de volver a poner `status='trial'` después!).

## Probar el KDS a mano

Con Supabase local corriendo, seed fresco y la app arrancada:

1. Abrí `http://localhost:3000/la-esquina/login` y entrá con `cocina@laesquina.test` / `omegasgi123` (o `owner@laesquina.test`, mismo acceso). Redirige a `/la-esquina/cocina`: fondo casi negro, header con contador de pendientes e indicador de conexión ("Conectado" en verde).
2. En otra pestaña (o el celular), escaneá/pegá el link de una mesa (`/la-esquina/m/<qr_token>`, ver sección anterior) y confirmá un pedido — debería aparecer en el KDS **en menos de 2 segundos**, sin recargar la página, con flash y sonido (tocá "Activar sonido" primero: los navegadores bloquean audio sin gesto del usuario).
3. Tocá el botón grande de la tarjeta para avanzar el estado: `Empezar a preparar` → `Marcar listo` → `Marcar entregado`. Cada paso se refleja también en `/la-esquina/pedido` del comensal (polling) y el pedido desaparece del KDS al llegar a `delivered`.
4. `Cancelar pedido` (solo visible en `pending`/`preparing`) prueba la otra rama de la máquina de estados de fase 1.
5. Para probar la recuperación tras un corte de red: cortá la conexión del dispositivo con el KDS abierto, confirmá un pedido nuevo desde otra pestaña, y reconectá — el KDS debe reconstruir el estado completo desde la DB (sin duplicar ni perder pedidos) apenas vuelve el `online` del browser, sin esperar el reintento de Realtime.
6. `Salir` cierra la sesión y vuelve a `/la-esquina/login`.

## Probar el panel del dueño a mano

Con Supabase local corriendo, seed fresco y la app arrancada, entrá en `http://localhost:3000/la-esquina/login` con `owner@laesquina.test` / `omegasgi123` (a diferencia del KDS, `/admin` es owner-only: `cocina@laesquina.test` debe quedar afuera).

1. **Menú** (`/la-esquina/admin/menu`): creá/editá/borrá categorías e ítems, tocá el toggle de disponibilidad. Confirmá en `/demo-bar/admin/menu` (con `owner@demobar.test`) que no ve nada de La Esquina.
2. **Marca** (`/la-esquina/admin/marca`): subí logo y portada, cambiá el `accent_color` — la carta pública (`/la-esquina`) debe reflejarlo. Las imágenes se guardan como `.webp` en el bucket `restaurant-assets`.
3. **Mesas** (`/la-esquina/admin/mesas`): creá una mesa, cerrá una sesión activa (el `qr_token` de la mesa no debe cambiar), intentá borrar una mesa con pedidos en su historial (debe fallar con un mensaje claro, no el error crudo de Postgres), y descargá el PDF de QRs.
4. **Pedidos** (`/la-esquina/admin/pedidos`): el historial solo debe mostrar pedidos de La Esquina, con filtros por estado y fecha funcionando.
5. **Métricas** (dashboard en `/la-esquina/admin`): `revenue`/`avgTicket` solo cuentan pedidos `delivered`; `orderCount` cuenta todo menos `cancelled`.

## Probar el panel super admin a mano

Con Supabase local corriendo, seed fresco y la app arrancada, entrá en `http://localhost:3000/super/login` con `admin@omegasgi.test` / `omegasgi123` (único usuario `super_admin` del seed).

1. El dashboard (`/super`) muestra 4 métricas globales (tenants activos, tenants en trial, pedidos totales, MRR estimado) y la lista de restaurantes con su estado y plan.
2. **Alta de restaurante** (`/super/nuevo`): completá datos del local, del dueño (nombre + email) y la cantidad de mesas iniciales, y confirmá. La pantalla de éxito muestra el email y una contraseña generada — **se muestra una sola vez**, copiala. Con esas credenciales podés entrar directo a `/{slug}/login` como owner del restaurante recién creado.
3. Confirmá que las mesas iniciales ya existen en `/{slug}/admin/mesas` del restaurante nuevo, y que el menú arranca vacío (listo para cargar desde `/admin/menu`).
4. Desde la lista, probá **Suspender** un tenant: visitá `/{slug}` de ese restaurante y confirmá que muestra la pantalla de "servicio pausado" (mismo bloqueo de fase 2). **Reactivar** lo vuelve a `active` (no a `trial`).
5. Probá **Extender trial** con una cantidad de días: el estado pasa a `trial` con `trial_ends_at` corrido esos días desde hoy (o desde el vencimiento actual si todavía no venció).
6. Con una cuenta `owner` (`owner@laesquina.test`) confirmá que no puede entrar a `/super` (redirige a `/super/login` con "sin acceso" si ya tiene sesión de owner activa, no de super_admin).

## Probar PWA, manifest y estados de error a mano

El Service Worker (`public/sw.js`) solo se registra en producción (`npm run build && npm run start`), nunca en `npm run dev` — no lo vas a ver activo si estás en modo desarrollo.

1. Con la app corriendo en producción (`npm run build && npm run start`), abrí `http://localhost:3000/la-esquina` y en DevTools → **Application → Manifest**: debe verse el manifest genérico de OmegaSGI (`/manifest.webmanifest`).
2. Logueate como `owner@laesquina.test` o `cocina@laesquina.test` en `/la-esquina/login` y entrá a `/la-esquina/cocina`: en **Application → Manifest** ahora debe verse un manifest propio ("La Esquina — Cocina", `start_url: /la-esquina/cocina`) — es el que hace que "Agregar a pantalla de inicio" desde el celular de cocina abra directo esa cocina.
3. **Application → Service Workers**: debe figurar `sw.js` activado y corriendo (solo en esta build de producción).
4. Visitá un slug inexistente (`/no-existe`): 404 con marca de OmegaSGI, no la página default de Next.
5. Mirá el `<head>` de `/la-esquina` (Ctrl+U / view-source) y confirmá los tags `og:title`, `og:description`, `og:image` — deberían apuntar a la portada del local si la subió desde `/admin/marca`, o a `/og-default.png` si no.

## Estado del proyecto

Construcción por fases con checkpoint obligatorio entre cada una (ver [docs/decisiones.md](docs/decisiones.md)). **Fase 0 — Fundaciones: completa. Fase 1 — Esquema + RLS + tests de aislamiento: completa. Fase 2 — Carta del cliente + flujo de pedido: completa. Fase 3 — KDS con Realtime: completa. Fase 4 — Panel del dueño: completa. Fase 5 — Panel super admin: completa. Fase 6 — PWA + pulido de producción: completa** (manifest + service worker, estados de carga/error en toda la app, SEO/OG de la carta, Lighthouse móvil 94/100, `docs/deploy.md` y `docs/runbook-alta-cliente.md`). Esperando OK para dar el proyecto por cerrado — no hay Fase 7 planeada en el brief original.
