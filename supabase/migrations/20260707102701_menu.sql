-- Menu structure: categories and items.

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index menu_categories_restaurant_id_idx on public.menu_categories (restaurant_id);

alter table public.menu_categories enable row level security;

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null references public.menu_categories (id) on delete cascade,
  name text not null,
  description text,
  price integer not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

comment on column public.menu_items.price is 'Price in cents (ARS centavos).';

create index menu_items_restaurant_id_idx on public.menu_items (restaurant_id);
create index menu_items_category_id_idx on public.menu_items (category_id);

alter table public.menu_items enable row level security;

create function private.check_menu_item_restaurant_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.restaurant_id <> (select restaurant_id from menu_categories where id = new.category_id) then
    raise exception 'menu_items.restaurant_id must match menu_categories.restaurant_id';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then
    raise exception 'menu_items.restaurant_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger menu_items_check_restaurant_id
  before insert or update on public.menu_items
  for each row execute function private.check_menu_item_restaurant_id();
