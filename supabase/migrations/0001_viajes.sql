-- =====================================================================
-- Itinerarios 0001 — «Mis viajes» (y enlace público para compartir)
-- Mismo proyecto de Supabase que ChamuFlac: todo lo de Itinerarios usa el prefijo itin_.
-- • Cada viaje es de su dueño (RLS): solo él lo ve, lo cambia o lo borra.
-- • share_id + is_public: si el dueño lo comparte, cualquiera con el enlace lo puede VER
--   (solo lectura, con la función itin_shared_trip; la tabla sigue cerrada).
-- • Hasta 300 viajes por cuenta y ~400 KB por viaje.
-- =====================================================================

create table if not exists public.itin_trips (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destination text not null check (char_length(destination) between 1 and 160),
  days_count  int  not null check (days_count between 1 and 30),
  start_date  date,
  form        jsonb not null default '{}'::jsonb,
  summary     jsonb,
  days        jsonb not null default '[]'::jsonb,
  place       jsonb,
  share_id    text unique check (share_id ~ '^[A-Za-z0-9_-]{10,32}$'),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint itin_trips_size check (pg_column_size(form) + coalesce(pg_column_size(summary), 0) + pg_column_size(days) < 400000)
);
create index if not exists itin_trips_owner on public.itin_trips (owner, updated_at desc);

alter table public.itin_trips enable row level security;

drop policy if exists "itin_trips_select_own" on public.itin_trips;
create policy "itin_trips_select_own" on public.itin_trips for select to authenticated using (owner = auth.uid());
drop policy if exists "itin_trips_insert_own" on public.itin_trips;
create policy "itin_trips_insert_own" on public.itin_trips for insert to authenticated with check (owner = auth.uid());
drop policy if exists "itin_trips_update_own" on public.itin_trips;
create policy "itin_trips_update_own" on public.itin_trips for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "itin_trips_delete_own" on public.itin_trips;
create policy "itin_trips_delete_own" on public.itin_trips for delete to authenticated using (owner = auth.uid());

revoke all on public.itin_trips from anon;
grant select, insert, update, delete on public.itin_trips to authenticated;

-- updated_at al día y límite de viajes por cuenta
create or replace function public.itin_trips_touch()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.itin_trips where owner = new.owner) >= 300 then
    raise exception 'Llegaste al máximo de 300 viajes guardados. Borrá alguno para guardar más.' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists itin_trips_touch on public.itin_trips;
create trigger itin_trips_touch before insert or update on public.itin_trips
  for each row execute function public.itin_trips_touch();

-- Ver un viaje compartido (cualquiera con el enlace; solo si el dueño lo hizo público)
create or replace function public.itin_shared_trip(p_share_id text)
returns table (destination text, days_count int, start_date date, form jsonb, summary jsonb, days jsonb, place jsonb, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.destination, t.days_count, t.start_date, t.form - 'notes', t.summary, t.days, t.place, t.updated_at
  from public.itin_trips t
  where t.share_id = p_share_id and t.is_public;
$$;
revoke all on function public.itin_shared_trip(text) from public;
grant execute on function public.itin_shared_trip(text) to anon, authenticated;
revoke all on function public.itin_trips_touch() from public, anon, authenticated;
