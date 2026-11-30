alter table public.profiles add column if not exists avatar_path text;

drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and (avatar_path is null or split_part(avatar_path, '/', 1) = auth.uid()::text));

-- Guests (not signed in) can view the feed read-only
grant select on public.posts to anon;
grant select (id, name, country, avatar_path) on public.profiles to anon;
grant select (post_id, user_id) on public.likes to anon;
grant select (id, post_id) on public.comments to anon;

create policy "Guests read posts" on public.posts for select to anon using (true);
create policy "Guests read profiles" on public.profiles for select to anon using (true);
create policy "Guests read likes" on public.likes for select to anon using (true);
create policy "Guests read comments" on public.comments for select to anon using (true);
create policy "Guests read media" on storage.objects for select to anon using (bucket_id = 'media');