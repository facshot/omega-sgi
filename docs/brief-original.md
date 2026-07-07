# OmegaSGI — Brief original

> Brief de producto/técnico tal como fue definido al inicio del proyecto (2026-07-06). Es la fuente de verdad para decisiones ambiguas; cualquier cambio posterior debe registrarse en `docs/decisiones.md`, no editando este archivo.

## Qué vamos a construir

OmegaSGI: un SaaS multi-tenant de pedidos QR para restaurantes. El comensal escanea un QR único por mesa, ve la carta en el navegador (sin app, sin registro), arma el pedido y lo confirma. El pedido aparece en tiempo real en un panel de cocina (KDS). El dueño gestiona menú y ve métricas desde un panel. Yo (super admin) doy de alta restaurantes y gestiono el negocio desde un panel propio.

Es UN solo deploy que sirve a N restaurantes (tenants). El aislamiento de datos entre restaurantes es la prioridad de seguridad número 1 del proyecto.

### Usuarios y sus contextos

- **Comensal (anónimo)**: celular propio, en la mesa, quiere pedir en menos de 60 segundos.
- **Cocina (rol kitchen)**: tablet/PC vieja a 2 metros, manos ocupadas, luz mala, turnos largos.
- **Dueño (rol owner)**: mira desde su celular entre tareas; quiere plata y pedidos en 5 segundos.
- **Yo (rol super_admin)**: alta/baja de tenants, estado de pago, métricas globales.

## Stack (no negociable)

- Next.js 15+ (App Router) con TypeScript estricto. Server Components por defecto, Server Actions para mutaciones.
- Supabase: Postgres + Auth + Realtime + Storage. Tipos generados con `supabase gen types typescript` y regenerados en cada cambio de esquema.
- Tailwind CSS (+ shadcn/ui si acelera, pero sin sobre-abstraer).
- Deploy target: Railway (Dockerfile o Nixpacks). Supabase cloud aparte.
- Migraciones SIEMPRE en `supabase/migrations/*.sql` versionadas. Nunca cambios manuales en el dashboard.
- Zod para validar todo input externo (formularios, params de URL, payloads).

## Reglas de trabajo

- Construcción por fases con checkpoints. Al terminar cada fase: resumen de lo hecho, instrucciones para probarlo manualmente, y FRENÁS hasta mi OK. No avances dos fases de corrido.
- Si una decisión de producto es ambigua, preguntame; si es técnica menor, decidí vos y documentala en `docs/decisiones.md`.
- Nombres de código/tablas/rutas en inglés; todo texto visible al usuario en español de Argentina (voseo): "Agregá al pedido", "Marcá como listo".
- Cada fase debe dejar el proyecto en estado deployable y sin features rotas a medias.
- Commits atómicos con mensajes claros por feature.

## Modelo de datos (esquema objetivo)

Tenant raíz: `restaurants`. TODO lo demás cuelga con `restaurant_id NOT NULL` + índice.

- **restaurants**: id, slug (único, url-safe), name, description, logo_url, cover_url, accent_color (hex, default '#D85A30'), status ('trial' | 'active' | 'suspended'), plan ('base' | 'full'), trial_ends_at, created_at.
- **profiles**: id (= auth.users.id), restaurant_id (null para super_admin), role ('super_admin' | 'owner' | 'kitchen'), display_name.
- **tables**: id, restaurant_id, number, qr_token (secreto por mesa, rotable), is_active.
- **table_sessions**: id, table_id, restaurant_id, session_token, status ('open' | 'closed'), opened_at, closed_at. Una sesión agrupa todos los pedidos de una visita; al cerrarla se invalidan sus tokens.
- **menu_categories**: id, restaurant_id, name, sort_order, is_active.
- **menu_items**: id, restaurant_id, category_id, name, description, price (integer, centavos), image_url, is_available (para "agotado" en caliente), sort_order.
- **orders**: id, restaurant_id, table_session_id, status ('pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled'), customer_note, created_at.
- **order_items**: id, order_id, restaurant_id, menu_item_id, item_name_snapshot, price_snapshot, quantity, note. (Snapshot de nombre y precio: si el dueño cambia el precio después, el pedido histórico no cambia.)
- **order_events**: id, order_id, restaurant_id, from_status, to_status, actor ('customer' | 'kitchen' | 'owner' | 'system'), created_at. Auditoría de la máquina de estados.

Máquina de estados del pedido: `pending → preparing → ready → delivered`. `cancelled` alcanzable desde `pending`/`preparing` solo por kitchen u owner. Ninguna otra transición es válida — validar en DB (trigger o constraint) además de en la app.

### RLS obligatorio en TODAS las tablas

- kitchen/owner: solo filas de su restaurant_id (owner escribe menú y mesas; kitchen solo lee menú y escribe estados de pedidos).
- Comensal (anon): NO lee ni escribe nada directamente con el anon key. Todos sus flujos pasan por Server Actions/route handlers que validan el session_token de la mesa contra table_sessions y usan service role del lado del servidor. El anon key expuesto no debe servir para nada sensible.
- super_admin: todo.
- Escribir tests de RLS: con dos tenants seed, verificar que las queries cruzadas fallan.

## Rutas

- `/` → landing mínima de OmegaSGI (una pantalla: qué es + CTA WhatsApp). Placeholder lindo, no invertir acá todavía.
- `/{slug}` → carta pública del restaurante (solo lectura, sin sesión de mesa: sirve para compartir por Instagram).
- `/{slug}/m/{qr_token}` → entrada por QR de mesa: valida token, abre/reutiliza table_session, setea cookie de sesión de mesa, redirige a la carta con modo pedido activo.
- `/{slug}/cocina` → KDS. Auth requerida, rol kitchen u owner del tenant.
- `/{slug}/admin` → panel del dueño. Auth requerida, rol owner del tenant.
- `/super` → panel super admin. Solo rol super_admin.
- Middleware: resuelve el tenant por slug, bloquea tenants 'suspended' con pantalla amable ("Este servicio está temporalmente pausado — contactá a soporte"), y redirige trials vencidos a una versión solo-lectura de la carta.

## Fases de construcción

### Fase 0 — Fundaciones

Scaffold del proyecto, Supabase local (`supabase init`), estructura de carpetas, lint/format, `.env.example` documentado, README con setup en 5 pasos. Seed script con 2 restaurantes de prueba ("La Esquina" y "Demo Bar") con menús realistas argentinos, mesas y usuarios de cada rol.

### Fase 1 — Esquema + RLS + tests de aislamiento

Todas las migraciones del modelo de datos, políticas RLS completas, trigger de máquina de estados, tests de aislamiento entre tenants. Esta fase se prueba sola, sin UI, con scripts de verificación.

### Fase 2 — Carta del cliente + flujo de pedido

`/{slug}` y `/{slug}/m/{qr_token}`: carta mobile-first, carrito, confirmación de pedido, pantalla de estado del pedido ("Tu pedido llegó a la cocina 🔥" → se actualiza en vivo cuando cocina lo marca listo). Sesión de mesa por cookie httpOnly. Rate limiting básico en creación de pedidos (por sesión y por IP).

### Fase 3 — KDS

`/{slug}/cocina`: grilla de pedidos pendientes/en preparación via Supabase Realtime, orden por antigüedad, timer por pedido con umbrales de color (verde <5 min, ámbar 5-10, rojo >10, configurables), sonido al llegar pedido nuevo, botón grande de transición de estado, indicador de conexión visible, reconexión automática con re-fetch completo al volver (nunca perder ni duplicar pedidos), y modo "recuperación": al reabrir la página, el estado se reconstruye 100% desde la DB.

### Fase 4 — Panel del dueño

`/{slug}/admin`: CRUD de categorías y productos (con upload de fotos a Storage, resize/compresión), toggle rápido de disponibilidad, gestión de mesas con generación de PDF imprimible de QRs (una tarjeta por mesa, con logo y color del local), branding del tenant (logo, portada, color de acento), métricas del día/semana (facturación, cantidad de pedidos, ticket promedio, top 5 productos), historial de pedidos con filtros, y cierre de mesa (cierra la table_session e invalida tokens).

### Fase 5 — Panel super admin

`/super`: alta de restaurante en un wizard (datos + owner + primeras mesas → listo para cargar menú), lista de tenants con estado y plan, suspender/reactivar, extender trial, métricas globales (tenants activos, pedidos totales, MRR estimado por plan). Preparado para enchufar cobro después: los campos ya existen, la pasarela NO se implementa ahora.

### Fase 6 — PWA + pulido de producción

Manifest + service worker (el KDS instalable a pantalla completa, la carta con cache de assets), estados de carga y error en todos los flujos, páginas 404/500 con marca, SEO básico de la carta pública (OG tags con foto del local), Lighthouse móvil de la carta > 85, y checklist de deploy a Railway documentada en `docs/deploy.md`.

## Diseño (spec visual por superficie)

Principio general: tres superficies, tres filosofías. Nada de UI genérica de template.

### Carta del cliente (mobile-first estricto)

- La marca visible es la del RESTAURANTE (logo, portada, accent_color del tenant aplicado a chips, botones y precios). OmegaSGI solo aparece como "Powered by OmegaSGI" discreto al pie.
- Header con nombre del local y número de mesa siempre visible cuando hay sesión activa.
- Categorías como chips horizontales deslizables, sticky al hacer scroll.
- Cards de producto: foto grande arriba (la foto vende), nombre + precio en la misma línea visual, descripción corta gris, stepper de cantidad + botón "Agregar" con el accent del tenant.
- Barra de carrito sticky abajo, siempre visible con total: "Pedir · $27.500". Fondo oscuro, contraste alto.
- Productos no disponibles: visibles pero apagados con etiqueta "Agotado" (que se vea que existe, para que lo pidan la próxima).
- Tipografía generosa (16px+), targets táctiles de 44px mínimo.

### KDS (dark, brutalista, legible a 2 metros)

- Fondo casi negro fijo (#14161A aprox), sin modo claro: menos fatiga y mejor en cocinas con luz irregular.
- Grilla de tarjetas por pedido: "Mesa N" enorme (24px+), items en 15px+, notas del cliente en gris diferenciado.
- Borde superior de la tarjeta de 4px con el color de urgencia por tiempo; timer visible en cada tarjeta.
- Un solo botón de acción por tarjeta, altura mínima 48px, que ocupa el ancho completo.
- Header fijo con contador de pendientes e indicador de conexión.
- CERO decoración. Nada de sombras, gradientes ni animaciones que distraigan (excepto un flash breve al entrar pedido nuevo, acompañando el sonido).

### Panel del dueño y super admin (SaaS limpio)

- Estética tipo Linear/Vercel: fondo claro, mucho aire, bordes hairline, sin sombras pesadas.
- Mobile-first también (el dueño lo mira desde el celular).
- 4 metric cards arriba, contenido denso abajo. Acciones frecuentes (toggle de disponibilidad) accesibles en 1 tap desde la lista, sin entrar al detalle.
- Panel super admin: misma base visual pero con la identidad OmegaSGI (casi negro + acento violeta/teal, isotipo Ω).

## Criterios de éxito final

- Alta de un restaurante nuevo completo (datos + menú de 20 productos + QRs en PDF) en menos de 10 minutos desde `/super` y `/{slug}/admin`.
- Con los 2 tenants seed: imposible leer/escribir datos cruzados, incluso con requests manuales a la API de Supabase con el anon key.
- Pedido creado → visible en el KDS en menos de 2 segundos.
- KDS sobrevive a 2 minutos sin red: al volver, muestra exactamente los pedidos correctos, sin pérdidas ni duplicados.
- Un QR fotografiado y usado desde otra ubicación después de cerrada la mesa NO puede crear pedidos.
- Lighthouse móvil de `/{slug}` > 85 en performance.
- `docs/` contiene: `decisiones.md`, `deploy.md`, y un runbook de "cómo doy de alta un cliente" para mí.
