-- RLS helper functions and policies for every table.
--
-- All authenticated app roles (super_admin, owner, kitchen) share the single
-- Postgres `authenticated` role used by PostgREST; the actual role lives in
-- profiles.role and is read by these helpers. `anon` gets no grants at all on
-- any table below: every anonymous (customer) flow goes through Server Actions
-- using the service role, which bypasses RLS entirely.
--
-- With supabase/config.toml no longer auto-exposing new public tables to the
-- Data API roles, explicit GRANTs to `authenticated` below are required for
-- PostgREST access to reach RLS at all (previously implicit).

create function private.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from profiles where id = auth.uid();
$$;

create function private.current_restaurant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select restaurant_id from profiles where id = auth.uid();
$$;

create function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(private.current_role() = 'super_admin', false);
$$;

create function private.is_staff_of(target_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    private.current_role() in ('owner', 'kitchen')
    and private.current_restaurant_id() = target_restaurant_id,
    false
  );
$$;

create function private.is_owner_of(target_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    private.current_role() = 'owner'
    and private.current_restaurant_id() = target_restaurant_id,
    false
  );
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- profiles -------------------------------------------------------------

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or private.is_super_admin());

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (private.is_super_admin());

create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid() or private.is_super_admin())
  with check (id = auth.uid() or private.is_super_admin());

create policy profiles_delete on public.profiles
  for delete to authenticated
  using (private.is_super_admin());

-- A profile owner may only ever touch their own display_name: role/restaurant_id
-- changes (privilege escalation) require super_admin, enforced here since RLS
-- alone cannot restrict which columns an UPDATE is allowed to change.
create function private.enforce_profile_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.is_super_admin()
    and (new.role <> old.role or new.restaurant_id is distinct from old.restaurant_id)
  then
    raise exception 'Only super_admin can change role or restaurant_id';
  end if;
  return new;
end;
$$;

create trigger profiles_enforce_self_update
  before update on public.profiles
  for each row execute function private.enforce_profile_self_update();

-- restaurants ------------------------------------------------------------

create policy restaurants_select on public.restaurants
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(id));

create policy restaurants_insert on public.restaurants
  for insert to authenticated
  with check (private.is_super_admin());

create policy restaurants_update on public.restaurants
  for update to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

create policy restaurants_delete on public.restaurants
  for delete to authenticated
  using (private.is_super_admin());

-- tables -------------------------------------------------------------

create policy tables_select on public.tables
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy tables_insert on public.tables
  for insert to authenticated
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy tables_update on public.tables
  for update to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id))
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy tables_delete on public.tables
  for delete to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id));

-- table_sessions -------------------------------------------------------

create policy table_sessions_select on public.table_sessions
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy table_sessions_insert on public.table_sessions
  for insert to authenticated
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy table_sessions_update on public.table_sessions
  for update to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id))
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy table_sessions_delete on public.table_sessions
  for delete to authenticated
  using (private.is_super_admin());

-- menu_categories ------------------------------------------------------

create policy menu_categories_select on public.menu_categories
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy menu_categories_insert on public.menu_categories
  for insert to authenticated
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy menu_categories_update on public.menu_categories
  for update to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id))
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy menu_categories_delete on public.menu_categories
  for delete to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id));

-- menu_items -------------------------------------------------------------

create policy menu_items_select on public.menu_items
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy menu_items_insert on public.menu_items
  for insert to authenticated
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy menu_items_update on public.menu_items
  for update to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id))
  with check (private.is_super_admin() or private.is_owner_of(restaurant_id));

create policy menu_items_delete on public.menu_items
  for delete to authenticated
  using (private.is_super_admin() or private.is_owner_of(restaurant_id));

-- orders -------------------------------------------------------------

create policy orders_select on public.orders
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy orders_insert on public.orders
  for insert to authenticated
  with check (private.is_super_admin());

create policy orders_update on public.orders
  for update to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id))
  with check (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy orders_delete on public.orders
  for delete to authenticated
  using (private.is_super_admin());

-- order_items -------------------------------------------------------------

create policy order_items_select on public.order_items
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy order_items_insert on public.order_items
  for insert to authenticated
  with check (private.is_super_admin());

create policy order_items_update on public.order_items
  for update to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

create policy order_items_delete on public.order_items
  for delete to authenticated
  using (private.is_super_admin());

-- order_events -------------------------------------------------------------

create policy order_events_select on public.order_events
  for select to authenticated
  using (private.is_super_admin() or private.is_staff_of(restaurant_id));

create policy order_events_insert on public.order_events
  for insert to authenticated
  with check (private.is_super_admin());

create policy order_events_delete on public.order_events
  for delete to authenticated
  using (private.is_super_admin());
