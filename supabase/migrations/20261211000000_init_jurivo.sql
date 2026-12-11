-- Jurivo: profiles + per-user saved state, with row level security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  app jsonb,          -- snapshot of the main app (was localStorage "jurivo_v2")
  game jsonb,         -- levels, quests, badges (was localStorage "jurivo_game_v1")
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_state enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Read own state" on public.user_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own state" on public.user_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own state" on public.user_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own state" on public.user_state
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep updated_at fresh on every change.
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger user_state_touch before update on public.user_state
  for each row execute function public.touch_updated_at();

-- Backend: create a profile and an empty state row whenever someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  insert into public.user_state (user_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
