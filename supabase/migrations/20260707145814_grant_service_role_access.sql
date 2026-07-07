-- `service_role` bypasses RLS (it has the bypassrls attribute), but bypassing
-- RLS is not the same as having the base SQL privilege on a table — Postgres
-- still checks GRANTs first. The Fase 1 RLS migration only granted to
-- `authenticated`, so every service-role query (all of the customer-facing
-- DAL in src/lib/data/) was actually getting "permission denied" the whole
-- time; this went unnoticed in Fase 1 because its pgTAP tests exercised
-- `service_role` only implicitly, never with a real query. See fase 2 in
-- docs/decisiones.md.
--
-- `alter default privileges` covers tables created by later migrations too
-- (owned by the same migration-running role), so this class of bug can't
-- recur in Fase 3-6. It's safe for `authenticated` as well: RLS still
-- applies to that role, so a new table with a grant but no policy yet is
-- simply inaccessible (deny-by-default), never a leak.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
