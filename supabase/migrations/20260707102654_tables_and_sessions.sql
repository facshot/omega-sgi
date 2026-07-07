-- Physical tables (mesas) and their visit sessions.

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  number integer not null check (number > 0),
  qr_token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, number)
);

comment on column public.tables.qr_token is 'Secret embedded in the table QR code. Rotate by regenerating this value.';

create index tables_restaurant_id_idx on public.tables (restaurant_id);

alter table public.tables enable row level security;

create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  session_token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint table_sessions_closed_at_matches_status check (
    (status = 'open' and closed_at is null)
    or (status = 'closed' and closed_at is not null)
  )
);

comment on table public.table_sessions is 'Groups every order from one visit. Closing it invalidates session_token.';

create index table_sessions_restaurant_id_idx on public.table_sessions (restaurant_id);
create index table_sessions_table_id_idx on public.table_sessions (table_id);

alter table public.table_sessions enable row level security;

-- restaurant_id is denormalized onto table_sessions (and every descendant table) so RLS
-- policies can filter with a plain column comparison instead of a join. This trigger is
-- what keeps that denormalization from ever drifting from the source of truth, which
-- would otherwise be a cross-tenant data leak.
create function private.check_table_session_restaurant_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.restaurant_id <> (select restaurant_id from tables where id = new.table_id) then
    raise exception 'table_sessions.restaurant_id must match tables.restaurant_id';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then
    raise exception 'table_sessions.restaurant_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger table_sessions_check_restaurant_id
  before insert or update on public.table_sessions
  for each row execute function private.check_table_session_restaurant_id();
