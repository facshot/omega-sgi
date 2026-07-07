# Decisiones técnicas

Registro de decisiones técnicas menores tomadas sin consultar (ver regla en el brief). Las decisiones de producto ambiguas se preguntan y no se listan acá.

## Fase 0 — Fundaciones

- **Next.js 16.2.10** en vez de 15.x: es la versión que trae `create-next-app@latest` al momento de arrancar el proyecto; cumple "15+" del stack no negociable.
- **Zod 4**: última major disponible; sin breaking changes relevantes para el uso planeado (parse de inputs simples).
- **Prettier + `prettier-plugin-tailwindcss`**: no estaba en el stack pero es estándar de facto con Tailwind; ordena clases automáticamente y evita discusiones de estilo. `eslint-config-prettier` desactiva reglas de ESLint que pisarían a Prettier.
- **`server-only`**: paquete de una línea que hace fallar el build si `src/lib/supabase/service.ts` (cliente con service role) se importa por error desde código de cliente.
- **Middleware mínimo en Fase 0**: solo refresca la sesión de Supabase (boilerplate estándar de `@supabase/ssr`). La resolución de tenant por slug, el bloqueo de `suspended` y el redirect de trial vencido (spec en el brief) se agregan en la fase que los necesita (Fase 1/2), para no dejar lógica a medio probar.
- **Rutas placeholder**: las páginas de `[slug]`, `[slug]/m/[qr_token]`, `[slug]/cocina`, `[slug]/admin` y `/super` existen como stubs con un texto indicando en qué fase se implementan, solo para fijar la estructura de carpetas.
- **`supabase/seed.sql` vacío por ahora**: el brief pide el seed script en Fase 0, pero sin las tablas de la Fase 1 (`restaurants`, `tables`, `menu_items`, etc.) no hay dónde insertar datos. Queda el archivo con el comentario de qué va a tener, y se completa con los 2 restaurantes de prueba en Fase 1, apenas exista el esquema.
