-- Schema per la sincronizzazione. Si incolla nell'SQL Editor di Neon e si può rieseguire senza perdere dati.
-- Poi: Data API > Refresh schema cache.

-- Chi può salvare i progressi. Non è raggiungibile dal browser: si modifica solo da qui.
create schema if not exists noriba;
create table if not exists noriba.allowed_people (email text primary key);

-- Vero se chi chiama ha un'email verificata presente nell'elenco.
create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from neon_auth."user" u
    join noriba.allowed_people a on lower(a.email) = lower(u.email)
    where u.id::text = (select auth.user_id()) and u."emailVerified"
  )
$$;
revoke all on function public.is_allowed() from public;
grant execute on function public.is_allowed() to authenticated;

-- Una riga per carta, più una riga '#settings' con le opzioni. `data` nullo: carta annullata.
create table if not exists public.progress (
  user_id text not null default auth.user_id(),
  course text not null check (course in ('ja', 'en')),
  id text not null check (length(id) <= 200),
  data jsonb check (length(data::text) <= 100000),
  updated bigint not null default 0,
  primary key (user_id, course, id)
);
create index if not exists progress_updated on public.progress (user_id, course, updated);

-- L'ora la mette il server, così l'orologio dei dispositivi non conta.
create or replace function noriba.stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  return new;
end $$;
drop trigger if exists stamp on public.progress;
create trigger stamp before insert or update on public.progress
  for each row execute function noriba.stamp();

alter table public.progress enable row level security;
drop policy if exists own_progress on public.progress;
create policy own_progress on public.progress for all to authenticated
  using ((select auth.user_id()) = user_id and (select public.is_allowed()))
  with check ((select auth.user_id()) = user_id and (select public.is_allowed()));

revoke all on public.progress from public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.progress to authenticated;
