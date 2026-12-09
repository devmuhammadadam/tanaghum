begin;

-- ============================================================
-- 1. PUBLIC PROFILE FIELDS
-- ============================================================

alter table public.profiles
  add column bio text,
  add column contact_email text,
  add column phone text,
  add column external_links jsonb;

alter table public.profiles
  add constraint profiles_bio_length_check
    check (bio is null or length(bio) <= 500),
  add constraint profiles_contact_email_length_check
    check (contact_email is null or length(contact_email) <= 254),
  add constraint profiles_phone_length_check
    check (phone is null or length(phone) <= 30),
  add constraint profiles_external_links_check
    check (
      external_links is null
      or case
        when jsonb_typeof(external_links) = 'array'
          then jsonb_array_length(external_links) <= 10
        else false
      end
    );

-- Existing SELECT column grants remain unchanged.
-- New fields are writable only by authenticated users.
-- The existing profiles_update_own RLS policy restricts
-- updates to the profile owner.

grant update (
  bio,
  contact_email,
  phone,
  external_links
)
on public.profiles
to authenticated;


-- ============================================================
-- 2. PUBLIC MEMBER PROFILE RPC
-- ============================================================

create or replace function public.get_public_member_profile(
  p_user_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'bio', p.bio,
    'contact_email', p.contact_email,
    'phone', p.phone,
    'external_links', coalesce(p.external_links, '[]'::jsonb),

    'projects', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', project.id,
            'name', project.name,
            'description', project.description,
            'created_at', project.created_at
          )
          order by project.created_at desc
        )
        from public.projects as project
        where project.visibility = 'public'::public.project_visibility
          and (
            project.owner_id = p.id
            or exists (
              select 1
              from public.project_members as membership
              where membership.project_id = project.id
                and membership.user_id = p.id
            )
          )
      ),
      '[]'::jsonb
    )
  )
  from public.profiles as p
  where p.id = p_user_id;
$$;


-- Restrict RPC execution explicitly.
revoke all on function public.get_public_member_profile(uuid)
from public, anon, authenticated;

grant execute on function public.get_public_member_profile(uuid)
to anon, authenticated;

commit;
