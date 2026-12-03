begin;

-- Remove the manually added table-level SELECT privilege.
-- Existing column-level SELECT grants remain intact.
revoke select on table public.profiles
from authenticated;


-- ============================================================
-- SECURE PROJECT MEMBER ROLE MANAGEMENT
-- ============================================================

create or replace function public.update_project_member_role(
  p_project_id uuid,
  p_user_id uuid,
  p_new_role public.project_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_target_role public.project_role;
begin
  -- Serialize role changes with membership changes and ownership transfers.
  select p.owner_id
  into v_owner_id
  from public.projects p
  where p.id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  if (select auth.uid()) is null
     or v_owner_id <> (select auth.uid()) then
    raise exception 'Only the project owner can change member roles';
  end if;

  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  if p_new_role is null
     or p_new_role not in ('admin', 'member') then
    raise exception 'New role must be admin or member';
  end if;

  select pm.role
  into v_target_role
  from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = p_user_id;

  if not found then
    raise exception 'Project member not found';
  end if;

  if v_target_role = 'owner' then
    raise exception 'Project owner role cannot be changed here';
  end if;

  update public.project_members
  set role = p_new_role
  where project_id = p_project_id
    and user_id = p_user_id;
end;
$$;


revoke all on function public.update_project_member_role(
  uuid,
  uuid,
  public.project_role
)
from public;

grant execute on function public.update_project_member_role(
  uuid,
  uuid,
  public.project_role
)
to authenticated;

commit;
