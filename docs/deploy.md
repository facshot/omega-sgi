# Deploy a producción

Checklist para llevar OmegaSGI de local a un deploy real: Supabase cloud + Railway. Seguir en orden la primera vez; después, cada deploy nuevo es solo `git push` (Railway redeploya solo) y, si hubo migraciones nuevas, el paso 3.

## 1. Crear el proyecto Supabase (cloud)

1. Creá un proyecto nuevo en [supabase.com](https://supabase.com/dashboard) (región cercana a tus usuarios).
2. Guardá de **Project Settings → API**: `Project URL`, `anon public key`, `service_role key` (este último es secreto — nunca lo pongas en el frontend ni lo commitees).
3. Instalá la Supabase CLI si no la tenés (`npm i -g supabase` o `npx supabase --version`) y logueate: `npx supabase login`.

## 2. Linkear el repo al proyecto y aplicar el esquema

```bash
npx supabase link --project-ref <project-ref>   # el ref está en la URL del dashboard
npx supabase db push                             # aplica supabase/migrations/*.sql, en orden
```

`supabase/seed.sql` **no se corre en producción** — son fixtures de desarrollo (usuarios de prueba `omegasgi123`, 2 restaurantes demo). El primer usuario real se crea a mano (paso 4).

Repetí `npx supabase db push` cada vez que se agregue una migración nueva; nunca edites el esquema a mano desde el dashboard (regla del proyecto, ver `docs/decisiones.md`).

## 3. Bucket de Storage

El bucket `restaurant-assets` (público, para logos/portadas/fotos de menú) se crea solo con las migraciones (`insert into storage.buckets` en `20260708120000_admin_branding_storage_metrics.sql`) — no hace falta crearlo a mano en el dashboard.

## 4. Crear el primer super_admin

Como no hay ningún flujo de self-signup (por diseño: `/super/nuevo` lo usa un super_admin ya logueado para dar de alta restaurantes), el primer usuario se crea a mano, una sola vez:

1. Dashboard de Supabase → **Authentication → Users → Add user** (con email + password, marcá "Auto Confirm User").
2. Copiá el `UID` del usuario recién creado.
3. **SQL Editor** del dashboard, corré:
   ```sql
   insert into public.profiles (id, restaurant_id, role, display_name)
   values ('<uid-del-paso-2>', null, 'super_admin', 'Tu nombre');
   ```
4. Entrá a `/super/login` en el deploy con ese email/password — desde ahí ya podés dar de alta restaurantes reales con el wizard de `/super/nuevo` (que sí crea `auth.users` + `profiles` + mesas de forma automática).

## 5. Variables de entorno en Railway

En el servicio de Railway, **Variables**:

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL del paso 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key del paso 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key del paso 1 (secreta) |
| `NEXT_PUBLIC_SITE_URL` | URL pública del deploy, sin barra final (ej. `https://omegasgi.up.railway.app` o tu dominio propio) — se usa para resolver los OG tags de la carta |

## 6. Deploy en Railway

Railway detecta Next.js solo vía Nixpacks (no hace falta Dockerfile: no hay pasos de build especiales). Configuración del servicio:

- **Build command**: automático (Nixpacks corre `npm install` + `npm run build`).
- **Start command**: sobreescribir a `next start -p $PORT` (Railway asigna el puerto por `$PORT`; el `npm start` del repo arranca en 3000 fijo para uso local, así que este override es solo para Railway, no toca `package.json`).
- Conectá el repo de GitHub, rama `main`, y activá auto-deploy en push.
- Una vez que resuelva el primer deploy, asigná un dominio (el de Railway sirve para arrancar; un dominio propio se agrega en **Settings → Networking → Custom Domain**) y actualizá `NEXT_PUBLIC_SITE_URL` si cambia.

## 7. Verificación post-deploy

Repetir contra el dominio real los checks manuales de cada fase (ver README, secciones "Probar ... a mano"), como mínimo:

- [ ] Alta de un restaurante de prueba desde `/super/nuevo` completa en <10 min.
- [ ] Aislamiento entre tenants: un owner solo ve datos de su restaurante (repetir el chequeo de `curl` de la sección de Fase 1 del README contra la API de Supabase cloud).
- [ ] Un pedido confirmado en la carta aparece en el KDS real en <2s.
- [ ] `/{slug}` de un restaurante inexistente devuelve 404 con marca; forzar un error (ej. cortar la red a mitad de un fetch) muestra el error boundary, no una pantalla en blanco.
- [ ] Manifest y Service Worker: `/manifest.webmanifest` responde, `/{slug}/cocina` ofrece "Instalar app" en el navegador del celular de cocina.
- [ ] Lighthouse móvil de `/{slug}` > 85 (correr `npx lighthouse <url>/{slug} --output=html` contra el deploy real, no solo local).
