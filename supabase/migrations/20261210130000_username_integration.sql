begin;

-- ============================================================
-- 1. PUBLIC PROJECT OWNER USERNAME
-- ============================================================

create or replace function public.get_public_project(
  p_project_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'description', p.description,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'owner', jsonb_build_object(
      'id', owner_profile.id,
      'full_name', owner_profile.full_name,
      'avatar_url', owner_profile.avatar_url,
      'username', owner_profile.username
    ),
    'members_count', (
      select count(*)::integer
      from public.project_members pm
      where pm.project_id = p.id
    )
  )
  from public.projects p
  join public.profiles owner_profile
    on owner_profile.id = p.owner_id
  where p.id = p_project_id
    and p.visibility = 'public'::public.project_visibility;
$$;

revoke all on function public.get_public_project(uuid)
from public, anon, authenticated;

grant execute on function public.get_public_project(uuid)
to anon, authenticated;


-- ============================================================
-- 2. PROJECT-SCOPED USERNAME LOOKUP
-- ============================================================

create or replace function public.get_project_member_usernames(
  p_project_id uuid
)
returns table (
  user_id uuid,
  username text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select p.owner_id
    into v_owner_id
  from public.projects p
  where p.id = p_project_id;

  if not found then
    raise exception 'Project not found';
  end if;

  if v_user_id <> v_owner_id
     and not exists (
       select 1
       from public.project_members pm
       where pm.project_id = p_project_id
         and pm.user_id = v_user_id
     ) then
    raise exception 'Not authorized to view project usernames';
  end if;

  return query
  with associated_users as (
    select p.owner_id as id
    from public.projects p
    where p.id = p_project_id

    union

    select pm.user_id
    from public.project_members pm
    where pm.project_id = p_project_id

    union

    select t.created_by
    from public.tasks t
    where t.project_id = p_project_id
      and t.created_by is not null

    union

    select c.user_id
    from public.task_comments c
    join public.tasks t on t.id = c.task_id
    where t.project_id = p_project_id
      and c.user_id is not null
  )
  select p.id, p.username
  from associated_users au
  join public.profiles p on p.id = au.id;
end;
$$;

revoke all on function public.get_project_member_usernames(uuid)
from public, anon, authenticated;

grant execute on function public.get_project_member_usernames(uuid)
to authenticated;


-- ============================================================
-- 3. JOIN REQUESTS: INCLUDE APPLICANT USERNAME
-- ============================================================

drop function public.list_project_join_requests(uuid);

create function public.list_project_join_requests(
  p_project_id uuid
)
returns table (
  id uuid,
  user_id uuid,
  full_name text,
  avatar_url text,
  username text,
  requested_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select p.owner_id
    into v_owner_id
  from public.projects p
  where p.id = p_project_id;

  if not found then
    raise exception 'Project not found';
  end if;

  if v_user_id <> v_owner_id
     and not exists (
       select 1
       from public.project_members pm
       where pm.project_id = p_project_id
         and pm.user_id = v_user_id
         and pm.role = 'admin'
     ) then
    raise exception 'Not authorized to view join requests';
  end if;

  return query
  select
    r.id,
    r.user_id,
    pr.full_name,
    pr.avatar_url,
    pr.username,
    r.requested_at
  from public.project_join_requests r
  join public.profiles pr on pr.id = r.user_id
  where r.project_id = p_project_id
  order by r.requested_at asc;
end;
$$;

revoke all on function public.list_project_join_requests(uuid)
from public, anon, authenticated;

grant execute on function public.list_project_join_requests(uuid)
to authenticated;

commit;
