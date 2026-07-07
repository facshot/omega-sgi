-- Tenant root (restaurants) and app users (profiles, 1:1 with auth.users).
-- Every other table in the schema hangs off restaurant_id.

create extension if not exists pgcrypto with schema extensions;

-- Helper functions used by RLS policies live outside the `public`/`graphql_public`
-- schemas exposed to PostgREST (see supabase/config.toml `api.schemas`), so they are
-- never reachable over the Data API even though they run as security definer.
create schema if not exists private;

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  logo_url text,
  cover_url text,
  accent_color text not null default '#D85A30',
  status text not null default 'trial' check (status in ('trial', 'active', 'suspended')),
  plan text not null default 'base' check (plan in ('base', 'full')),
  trial_ends_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.restaurants is 'Tenant root. Every other table hangs off restaurant_id.';

alter table public.restaurants enable row level security;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  restaurant_id uuid references public.restaurants (id) on delete cascade,
  role text not null check (role in ('super_admin', 'owner', 'kitchen')),
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint profiles_restaurant_matches_role check (
    (role = 'super_admin' and restaurant_id is null)
    or (role in ('owner', 'kitchen') and restaurant_id is not null)
  )
);

comment on table public.profiles is 'App-level identity for auth.users. super_admin has no restaurant_id.';

create index profiles_restaurant_id_idx on public.profiles (restaurant_id);

alter table public.profiles enable row level security;
