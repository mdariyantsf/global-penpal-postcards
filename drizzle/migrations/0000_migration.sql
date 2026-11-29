create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  country text not null default '' check (char_length(country) <= 80),
  language text not null default '' check (char_length(language) <= 80),
  bio text not null default '' check (char_length(bio) <= 1000),
  interests text not null default '' check (char_length(interests) <= 500),
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks(blocked_id);
grant select, insert, delete on public.blocks to authenticated;
grant all on public.blocks to service_role;
alter table public.blocks enable row level security;
create policy "Read own blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "Create own blocks" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "Delete own blocks" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

create or replace function public.is_blocked_between(_a uuid, _b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = _a and blocked_id = _b) or (blocker_id = _b and blocked_id = _a))
$$;

create policy "Members read profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin') or not public.is_blocked_between(auth.uid(), id));
create policy "Update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 2000),
  media_path text,
  media_type text check (media_type in ('image','video')),
  created_at timestamptz not null default now(),
  check (char_length(content) > 0 or media_path is not null)
);
create index posts_user_idx on public.posts(user_id);
create index posts_created_idx on public.posts(created_at desc);
grant select, insert, delete on public.posts to authenticated;
grant all on public.posts to service_role;
alter table public.posts enable row level security;
create policy "Read posts" on public.posts for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin') or not public.is_blocked_between(auth.uid(), user_id));
create policy "Create own posts" on public.posts for insert to authenticated
  with check (user_id = auth.uid() and (media_path is null or split_part(media_path, '/', 1) = auth.uid()::text));
create policy "Delete own posts or admin" on public.posts for delete to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index likes_user_idx on public.likes(user_id);
grant select, insert, delete on public.likes to authenticated;
grant all on public.likes to service_role;
alter table public.likes enable row level security;
create policy "Read likes" on public.likes for select to authenticated using (true);
create policy "Like as self" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id));
create policy "Unlike own" on public.likes for delete to authenticated using (user_id = auth.uid());

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments(post_id);
create index comments_user_idx on public.comments(user_id);
grant select, insert, delete on public.comments to authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "Read comments" on public.comments for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin') or not public.is_blocked_between(auth.uid(), user_id));
create policy "Comment as self" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id));
create policy "Delete own comments or admin" on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.pen_pals (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
create unique index pen_pals_pair_idx on public.pen_pals (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index pen_pals_requester_idx on public.pen_pals(requester_id);
create index pen_pals_addressee_idx on public.pen_pals(addressee_id);
grant select, insert, update, delete on public.pen_pals to authenticated;
grant all on public.pen_pals to service_role;
alter table public.pen_pals enable row level security;
create policy "Read own pen pal links" on public.pen_pals for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));
create policy "Send request" on public.pen_pals for insert to authenticated
  with check (requester_id = auth.uid() and status = 'pending' and not public.is_blocked_between(requester_id, addressee_id));
create policy "Accept request" on public.pen_pals for update to authenticated
  using (addressee_id = auth.uid() and status = 'pending') with check (addressee_id = auth.uid() and status = 'accepted');
create policy "Decline or remove" on public.pen_pals for delete to authenticated
  using (auth.uid() in (requester_id, addressee_id));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  check ((post_id is not null)::int + (profile_id is not null)::int = 1)
);
create index reports_reporter_idx on public.reports(reporter_id);
create index reports_post_idx on public.reports(post_id);
create index reports_profile_idx on public.reports(profile_id);
grant select, insert, delete on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "File reports" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "Admins read reports" on public.reports for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete reports" on public.reports for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- Signup: require rules acceptance, create profile, grant admin to the verified owner email
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'accepted_rules', '') <> 'true' then
    raise exception 'You must be 13 or older and accept the community rules';
  end if;
  insert into public.profiles (id, name) values (new.id, left(coalesce(new.raw_user_meta_data->>'name', ''), 80));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.grant_admin_for_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and lower(new.email) = 'ariyantsf@gmail.com' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict (user_id, role) do nothing;
  end if;
  return new;
end; $$;
create trigger on_auth_user_created_admin after insert on auth.users for each row execute function public.grant_admin_for_owner();
create trigger on_auth_user_confirmed_admin after update of email_confirmed_at on auth.users for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null) execute function public.grant_admin_for_owner();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.grant_admin_for_owner() from public, anon, authenticated;