-- Regresion: `service_role` bypasea RLS pero igual necesita el GRANT base de
-- SQL sobre cada tabla (ver fase 2 en docs/decisiones.md). Sin esto, todo el
-- DAL de src/lib/data/ (que corre con service role) devuelve "permission
-- denied" en silencio para cualquier tabla nueva a la que le falte el grant.

create extension if not exists pgtap;

begin;
select no_plan();

select ok(
  has_table_privilege('service_role', 'public.' || t.table_name, 'select'),
  'service_role tiene SELECT sobre ' || t.table_name
)
from information_schema.tables t
where t.table_schema = 'public' and t.table_type = 'BASE TABLE';

select ok(
  has_table_privilege('service_role', 'public.' || t.table_name, 'insert'),
  'service_role tiene INSERT sobre ' || t.table_name
)
from information_schema.tables t
where t.table_schema = 'public' and t.table_type = 'BASE TABLE';

select * from finish();
rollback;
