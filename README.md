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
```

## Estado del proyecto

Construcción por fases con checkpoint obligatorio entre cada una (ver [docs/decisiones.md](docs/decisiones.md)). **Fase 0 — Fundaciones: completa.** Esperando OK para arrancar la **Fase 1 — Esquema + RLS + tests de aislamiento**.
