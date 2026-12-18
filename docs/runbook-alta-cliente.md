# Runbook: cómo doy de alta un cliente nuevo

Guía rápida para el super_admin (yo) cuando entra un restaurante nuevo. Todo pasa por `/super`, ya en producción.

## 1. Antes de arrancar el wizard

Necesitás del dueño:

- Nombre del local y una descripción corta (opcional, aparece en la carta y en el OG de WhatsApp/redes).
- El **slug** que va a tener en la URL (`omegasgi.app/<slug>`) — minúsculas, números y guiones, sin espacios. Chequeá que no exista ya.
- Color de acento de la marca (hex) — si no tiene uno definido, cualquier color sirve para arrancar, se cambia después desde `/admin/marca`.
- Email del dueño (con eso se le crea el usuario `owner`).
- Cantidad de mesas para arrancar (se pueden agregar/borrar después desde `/admin/mesas`, pero conviene poner el número real para no tener que volver).
- Plan (`base` o `full`) y días de trial (14 por default).

## 2. Alta desde el wizard

1. Entrá a `/super` con tu cuenta de super_admin.
2. **+ Nuevo restaurante** → completá los datos de arriba.
3. Confirmá. La pantalla de éxito muestra el **email y una contraseña generada** — **se muestra una sola vez**. Copiala antes de salir de esa pantalla (no hay forma de volver a verla).

Si el alta falla (ej. slug repetido), no queda nada a medio crear — se puede reintentar directo.

## 3. Entregarle el acceso al dueño

Pasale por tu canal habitual (WhatsApp, email):

- URL de su local: `omegasgi.app/<slug>`
- URL de login de staff: `omegasgi.app/<slug>/login`
- Su email + la contraseña generada en el paso 2.
- Avisale que puede cambiar la contraseña desde el flujo estándar de "olvidé mi contraseña" de Supabase Auth si la pierde (este panel no tiene una pantalla propia para eso).

## 4. Ayudarlo a arrancar

El restaurante nace con las mesas creadas pero **sin menú** (a propósito, para que lo cargue el dueño). Guialo a:

1. `/admin/menu` — crear categorías y productos.
2. `/admin/marca` — logo, portada, confirmar el color de acento.
3. `/admin/mesas` — descargar el PDF de QRs e imprimirlos.
4. Pedirle a alguien del local que haga un pedido de prueba escaneando un QR, y que otra persona lo vea aparecer en `/{slug}/cocina` (necesita loguearse ahí con el mismo usuario `owner`, o crear un usuario `kitchen` — hoy eso último no tiene UI, se hace a mano vía SQL si hace falta un usuario aparte para cocina).

## 5. Gestión continua

Desde `/super`, sobre la fila del restaurante:

- **Suspender**: corta el acceso a la carta (`servicio pausado`) — para impagos o bajas temporales. No borra nada.
- **Reactivar**: pasa a `active` directo (no reinicia el trial) — para cuando vuelve a estar al día.
- **Extender trial**: suma días de trial — para clientes que piden más tiempo de prueba.

Las métricas globales del dashboard (`/super`) dan un pantallazo de tenants activos/en trial, pedidos totales y MRR estimado (con precio de plan hardcodeado, ver `docs/decisiones.md` fase 5, hasta que haya pricing real).
