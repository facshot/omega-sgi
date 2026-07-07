-- Orders, their line items, and the audit trail of status changes.

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  table_session_id uuid not null references public.table_sessions (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'preparing', 'ready', 'delivered', 'cancelled')),
  customer_note text,
  created_at timestamptz not null default now()
);

create index orders_restaurant_id_idx on public.orders (restaurant_id);
create index orders_table_session_id_idx on public.orders (table_session_id);

alter table public.orders enable row level security;

create function private.check_order_restaurant_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.restaurant_id <> (select restaurant_id from table_sessions where id = new.table_session_id) then
    raise exception 'orders.restaurant_id must match table_sessions.restaurant_id';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then
    raise exception 'orders.restaurant_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger orders_check_restaurant_id
  before insert or update on public.orders
  for each row execute function private.check_order_restaurant_id();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name_snapshot text not null,
  price_snapshot integer not null check (price_snapshot >= 0),
  quantity integer not null check (quantity > 0),
  note text
);

comment on table public.order_items is
  'Snapshots item_name/price at order time so later menu edits do not rewrite history.';

create index order_items_restaurant_id_idx on public.order_items (restaurant_id);
create index order_items_order_id_idx on public.order_items (order_id);

alter table public.order_items enable row level security;

create function private.check_order_item_restaurant_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.restaurant_id <> (select restaurant_id from orders where id = new.order_id) then
    raise exception 'order_items.restaurant_id must match orders.restaurant_id';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then
    raise exception 'order_items.restaurant_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger order_items_check_restaurant_id
  before insert or update on public.order_items
  for each row execute function private.check_order_item_restaurant_id();

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  from_status text check (from_status in ('pending', 'preparing', 'ready', 'delivered', 'cancelled')),
  to_status text not null check (to_status in ('pending', 'preparing', 'ready', 'delivered', 'cancelled')),
  actor text not null check (actor in ('customer', 'kitchen', 'owner', 'system')),
  created_at timestamptz not null default now()
);

comment on table public.order_events is 'Audit trail of the order status state machine, written only by triggers.';

create index order_events_restaurant_id_idx on public.order_events (restaurant_id);
create index order_events_order_id_idx on public.order_events (order_id);

alter table public.order_events enable row level security;

create function private.check_order_event_restaurant_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.restaurant_id <> (select restaurant_id from orders where id = new.order_id) then
    raise exception 'order_events.restaurant_id must match orders.restaurant_id';
  end if;
  return new;
end;
$$;

create trigger order_events_check_restaurant_id
  before insert on public.order_events
  for each row execute function private.check_order_event_restaurant_id();
