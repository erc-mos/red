-- RED site: database setup (run once in Supabase → SQL Editor)

-- Shared records (rules, consultations, rate cases, reports, submissions, fund snapshots, settings)
create table if not exists public.docs (
  coll text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (coll, id)
);
alter table public.docs enable row level security;
drop policy if exists "team read docs" on public.docs;
drop policy if exists "team insert docs" on public.docs;
drop policy if exists "team update docs" on public.docs;
drop policy if exists "team delete docs" on public.docs;
create policy "team read docs" on public.docs for select to authenticated using (true);
create policy "team insert docs" on public.docs for insert to authenticated with check (true);
create policy "team update docs" on public.docs for update to authenticated using (true) with check (true);
create policy "team delete docs" on public.docs for delete to authenticated using (true);

-- Names shown for "updated by"
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text
);
alter table public.profiles enable row level security;
drop policy if exists "team read profiles" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "team read profiles" on public.profiles for select to authenticated using (true);
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
insert into public.profiles (id, email, name)
  select id, email, split_part(email, '@', 1) from auth.users on conflict (id) do nothing;

-- Live updates
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- Private file storage (data sets, uploaded PDFs/workbooks)
insert into storage.buckets (id, name, public) values ('red', 'red', false)
  on conflict (id) do nothing;
drop policy if exists "team read files" on storage.objects;
drop policy if exists "team add files" on storage.objects;
drop policy if exists "team change files" on storage.objects;
drop policy if exists "team delete files" on storage.objects;
create policy "team read files" on storage.objects for select to authenticated using (bucket_id = 'red');
create policy "team add files" on storage.objects for insert to authenticated with check (bucket_id = 'red');
create policy "team change files" on storage.objects for update to authenticated using (bucket_id = 'red') with check (bucket_id = 'red');
create policy "team delete files" on storage.objects for delete to authenticated using (bucket_id = 'red');

-- Invited people can sign in with an emailed code right away (no invitation link needed).
-- Open sign-up stays off, so only people added by an admin ever get an account.
create or replace function public.auto_confirm_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is null then new.email_confirmed_at := now(); end if;
  return new;
end $$;
drop trigger if exists before_auth_user_insert on auth.users;
create trigger before_auth_user_insert before insert on auth.users
  for each row execute function public.auto_confirm_new_user();
update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
-- Roles: admin / member. Admins can delete records and manage the team; members can view, add and edit.
alter table public.profiles add column if not exists role text not null default 'member';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin','member'));
insert into public.profiles (id, email, name)
  select id, email, split_part(email, '@', 1) from auth.users on conflict (id) do nothing;
update public.profiles set role = 'admin' where lower(email) = 'kamcaagbay@erc.ph';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- only admins change roles (members could otherwise promote themselves)
drop policy if exists "own profile update" on public.profiles;
drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- only admins delete records and files
drop policy if exists "team delete docs" on public.docs;
drop policy if exists "admin delete docs" on public.docs;
create policy "admin delete docs" on public.docs for delete to authenticated using (public.is_admin());
drop policy if exists "team delete files" on storage.objects;
drop policy if exists "admin delete files" on storage.objects;
create policy "admin delete files" on storage.objects for delete to authenticated using (bucket_id = 'red' and public.is_admin());

select email, role from public.profiles;

-- Let signed-in team members use the tables (row-level security above still applies)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, update on public.profiles to authenticated;
grant execute on function public.is_admin() to authenticated;
