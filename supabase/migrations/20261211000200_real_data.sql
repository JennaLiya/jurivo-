-- Jurivo: real shared data (directory, community wall, matters) and server-side XP.

-- 1. Directory: people choose to list themselves. Listed profiles are public.
alter table public.profiles
  add column headline text,
  add column bio text,
  add column kind text not null default 'law' check (kind in ('law', 'exp')),
  add column city text,
  add column country text,
  add column areas text[] not null default '{}',
  add column languages text,
  add column years int check (years between 0 and 80),
  add column listed boolean not null default false;

alter table public.profiles add constraint profiles_text_len check (
  coalesce(length(display_name), 0) <= 80 and coalesce(length(headline), 0) <= 120 and
  coalesce(length(bio), 0) <= 1000 and coalesce(length(city), 0) <= 80 and
  coalesce(length(country), 0) <= 80 and coalesce(length(languages), 0) <= 120);

create policy "Anyone can read listed profiles" on public.profiles
  for select to anon, authenticated using (listed);
grant select on public.profiles to anon;

-- 2. Community wall: real posts, replies and "helpful" votes shared by everyone.
create table public.posts (
  id bigint generated always as identity primary key,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text,
  author_headline text,
  area text not null,
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_id);

create table public.post_replies (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index post_replies_post_idx on public.post_replies (post_id);
create index post_replies_author_idx on public.post_replies (author_id);

create table public.post_helpful (
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_helpful_user_idx on public.post_helpful (user_id);

alter table public.posts enable row level security;
alter table public.post_replies enable row level security;
alter table public.post_helpful enable row level security;

create policy "Anyone can read posts" on public.posts for select to anon, authenticated using (true);
create policy "Write own posts" on public.posts for insert to authenticated with check ((select auth.uid()) = author_id);
create policy "Delete own posts" on public.posts for delete to authenticated using ((select auth.uid()) = author_id);

create policy "Anyone can read replies" on public.post_replies for select to anon, authenticated using (true);
create policy "Write own replies" on public.post_replies for insert to authenticated with check ((select auth.uid()) = author_id);
create policy "Delete own replies" on public.post_replies for delete to authenticated using ((select auth.uid()) = author_id);

create policy "Anyone can read helpful votes" on public.post_helpful for select to anon, authenticated using (true);
create policy "Add own vote" on public.post_helpful for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Remove own vote" on public.post_helpful for delete to authenticated using ((select auth.uid()) = user_id);

grant select on public.posts, public.post_replies, public.post_helpful to anon, authenticated;
grant insert (area, body), delete on public.posts to authenticated;
grant insert (post_id, body), delete on public.post_replies to authenticated;
grant insert (post_id), delete on public.post_helpful to authenticated;

-- Server rules for posting: stamp the author's name, and limit spam.
create function public.stamp_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare recent int;
begin
  select count(*) into recent from public.posts
    where author_id = new.author_id and created_at > now() - interval '1 hour';
  if recent >= 10 then
    raise exception 'Posting limit reached. Try again in an hour.' using errcode = 'P0001';
  end if;
  select display_name, headline into new.author_name, new.author_headline
    from public.profiles where id = new.author_id;
  return new;
end;
$$;

create function public.stamp_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare recent int;
begin
  select count(*) into recent from public.post_replies
    where author_id = new.author_id and created_at > now() - interval '1 hour';
  if recent >= 30 then
    raise exception 'Reply limit reached. Try again in an hour.' using errcode = 'P0001';
  end if;
  select display_name into new.author_name from public.profiles where id = new.author_id;
  return new;
end;
$$;

revoke execute on function public.stamp_post() from public, anon, authenticated;
revoke execute on function public.stamp_reply() from public, anon, authenticated;
create trigger posts_stamp before insert on public.posts for each row execute function public.stamp_post();
create trigger post_replies_stamp before insert on public.post_replies for each row execute function public.stamp_reply();

-- 3. Matters: saved as real rows, kept in step with the app automatically.
create table public.matters (
  user_id uuid not null references auth.users (id) on delete cascade,
  position int not null,
  name text not null,
  description text,
  team text[] not null default '{}',
  saved_at timestamptz,
  primary key (user_id, position)
);
alter table public.matters enable row level security;
create policy "Read own matters" on public.matters for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.matters to authenticated;

-- When the app saves, copy matters into rows and the name/headline/bio into the profile.
create function public.sync_from_app_state() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.app is not distinct from old.app then
    return new;
  end if;

  delete from public.matters where user_id = new.user_id;
  if jsonb_typeof(new.app -> 'matters') = 'array' then
    insert into public.matters (user_id, position, name, description, team, saved_at)
    select new.user_id, (m.ord - 1)::int,
           left(coalesce(m.val ->> 'n', 'Untitled matter'), 200),
           left(m.val ->> 't', 5000),
           coalesce(array(select jsonb_array_elements_text(
             case when jsonb_typeof(m.val -> 'team') = 'array' then m.val -> 'team' else '[]'::jsonb end)), '{}'),
           case when (m.val ->> 'ts') ~ '^[0-9]+$' then to_timestamp((m.val ->> 'ts')::bigint / 1000.0) end
    from jsonb_array_elements(new.app -> 'matters') with ordinality as m(val, ord)
    where jsonb_typeof(m.val) = 'object'
    limit 500;
  end if;

  update public.profiles set
    display_name = case when nullif(trim(new.app ->> 'pn'), '') is not null and new.app ->> 'pn' <> 'You'
                        then left(trim(new.app ->> 'pn'), 80) else display_name end,
    headline = coalesce(left(nullif(trim(new.app ->> 'pr'), ''), 120), headline),
    bio = coalesce(left(nullif(trim(new.app ->> 'pbio'), ''), 1000), bio)
  where id = new.user_id;
  return new;
end;
$$;
revoke execute on function public.sync_from_app_state() from public, anon, authenticated;
create trigger user_state_sync after insert or update of app on public.user_state
  for each row execute function public.sync_from_app_state();

-- 4. Server-side XP: earned only from things the database can verify.
create function public.verified_xp(uid uuid) returns table (
  xp int, posts int, replies int, helpful_received int, matters int, listed boolean
)
language sql stable security definer set search_path = '' as $$
  with c as (
    select
      (select count(*) from public.posts p where p.author_id = uid)::int as posts,
      (select count(*) from public.post_replies r where r.author_id = uid)::int as replies,
      (select count(*) from public.post_helpful h join public.posts p on p.id = h.post_id
         where p.author_id = uid and h.user_id <> uid)::int as helpful_received,
      (select count(*) from public.matters m where m.user_id = uid)::int as matters,
      coalesce((select pr.listed from public.profiles pr where pr.id = uid), false) as listed
  )
  select (least(c.posts, 20) * 5 + least(c.replies, 50) * 3 + c.helpful_received * 2
          + least(c.matters, 20) * 4 + case when c.listed then 20 else 0 end)::int,
         c.posts, c.replies, c.helpful_received, c.matters, c.listed
  from c;
$$;

create function public.my_xp() returns table (
  xp int, posts int, replies int, helpful_received int, matters int, listed boolean
)
language sql stable security definer set search_path = '' as $$
  select * from public.verified_xp(auth.uid());
$$;

create function public.leaderboard(max_rows int default 20) returns table (
  name text, headline text, country text, xp int
)
language sql stable security definer set search_path = '' as $$
  select pr.display_name, pr.headline, pr.country, v.xp
  from public.profiles pr cross join lateral public.verified_xp(pr.id) v
  where pr.listed
  order by v.xp desc, pr.created_at
  limit least(greatest(max_rows, 1), 100);
$$;

revoke execute on function public.verified_xp(uuid) from public, anon, authenticated;
grant execute on function public.my_xp() to authenticated;
grant execute on function public.leaderboard(int) to anon, authenticated;

-- Profiles: let users update their listing fields (id and timestamps stay server-owned).
revoke update on public.profiles from authenticated;
grant update (display_name, headline, bio, kind, city, country, areas, languages, years, listed)
  on public.profiles to authenticated;

-- my_xp is for signed-in users only; leaderboard is public on purpose (it returns only listed profiles and totals).
revoke execute on function public.my_xp() from public, anon;
grant execute on function public.my_xp() to authenticated;
revoke execute on function public.leaderboard(int) from public;
grant execute on function public.leaderboard(int) to anon, authenticated;
