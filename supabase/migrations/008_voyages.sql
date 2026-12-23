-- =============================================================================
-- Migration 008 — voyages : programme, réservations, budget et envies
-- Réservé aux éditeurs : ni lisible ni modifiable par les visiteurs.
-- À exécuter une fois dans Supabase > SQL Editor (sans risque si relancée).
-- Un voyage sans dates est une « envie » de destination.
-- =============================================================================
create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(trim(title)) > 0),
  city        text not null default '',
  start_date  date,
  end_date    date,
  currency    text not null default 'CAD' check (currency in ('CAD','EUR','USD')),
  budget      numeric(10,2) check (budget >= 0),
  note        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((start_date is null) = (end_date is null)),
  check (end_date >= start_date)
);

-- Tout ce que contient un voyage. Sans jour = idée pas encore placée.
create table if not exists public.trip_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  kind        text not null default 'activite' check (kind in ('activite','logement','transport','repas','depense')),
  title       text not null check (length(trim(title)) > 0),
  day         date,
  at_time     time,
  amount      numeric(10,2) check (amount >= 0),
  booked      boolean not null default false,
  link        text not null default '',
  note        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists trip_items_trip_idx on public.trip_items (trip_id, day);

drop trigger if exists trips_touch on public.trips;
create trigger trips_touch before update on public.trips
  for each row execute function public.touch_updated_at();
drop trigger if exists trip_items_touch on public.trip_items;
create trigger trip_items_touch before update on public.trip_items
  for each row execute function public.touch_updated_at();

alter table public.trips enable row level security;
alter table public.trip_items enable row level security;
revoke all on public.trips, public.trip_items from anon;
grant select, insert, update, delete on public.trips, public.trip_items to authenticated;

drop policy if exists "trips: éditeurs seulement" on public.trips;
create policy "trips: éditeurs seulement" on public.trips
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists "trip_items: éditeurs seulement" on public.trip_items;
create policy "trip_items: éditeurs seulement" on public.trip_items
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
