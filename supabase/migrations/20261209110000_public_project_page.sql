begin;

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
      'avatar_url', owner_profile.avatar_url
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

commit;
