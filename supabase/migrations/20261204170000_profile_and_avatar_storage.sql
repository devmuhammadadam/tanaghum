begin;

-- ============================================================
-- 1. AUTH PROFILE SYNCHRONIZATION
-- ============================================================

-- Remove the old trigger that synchronized both email and
-- metadata, which could overwrite profile edits with stale data.

drop trigger if exists on_auth_user_updated
on auth.users;


-- Profile data is initialized only when a user is created.
-- Existing profile data is never overwritten by Auth metadata.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then
    raise exception 'Tanaghum requires an email address';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url
  )
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;


-- Synchronize email only when the Auth email actually changes.

create or replace function public.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then
    raise exception 'Tanaghum requires an email address';
  end if;

  update public.profiles
  set email = new.email
  where id = new.id;

  return new;
end;
$$;


drop trigger if exists on_auth_user_email_updated
on auth.users;

create trigger on_auth_user_email_updated
after update of email
on auth.users
for each row
when (old.email is distinct from new.email)
execute function public.sync_auth_user_email();


-- Reconcile existing profile emails with Auth.

update public.profiles as p
set email = u.email
from auth.users as u
where p.id = u.id
  and p.email is distinct from u.email;


-- These functions are intended for trigger execution only.

revoke all on function public.handle_new_auth_user()
from public, anon, authenticated;

revoke all on function public.sync_auth_user_email()
from public, anon, authenticated;


-- ============================================================
-- 2. AVATAR STORAGE BUCKET
-- ============================================================

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array[
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
);


-- ============================================================
-- 3. AVATAR STORAGE POLICIES
-- ============================================================

-- Public bucket: reading images does not require an authenticated
-- user. Uploading, updating and deleting remain owner-restricted.

drop policy if exists "Users can upload their own avatars"
on storage.objects;

create policy "Users can upload their own avatars"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


drop policy if exists "Users can update their own avatars"
on storage.objects;

create policy "Users can update their own avatars"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


drop policy if exists "Users can delete their own avatars"
on storage.objects;

create policy "Users can delete their own avatars"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


commit;
