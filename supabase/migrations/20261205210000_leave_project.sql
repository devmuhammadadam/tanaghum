begin;

-- ============================================================
-- TANAGHUM: LEAVE PROJECT
-- Allow project admins and members to leave their own project.
-- Project owners cannot leave their projects.
-- ============================================================

create or replace function public.leave_project(
  p_project_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_role public.project_role;
begin
  -- Require an authenticated user.
  v_user_id := (select auth.uid());

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Serialize membership changes for this project.
  perform 1
  from public.projects
  where id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  -- Determine the caller's own membership role.
  select pm.role
  into v_role
  from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = v_user_id;

  if not found then
    raise exception 'You are not a member of this project';
  end if;

  -- The project owner cannot leave their own project.
  if v_role = 'owner' then
    raise exception 'Project owner cannot leave the project';
  end if;

  -- Only admins and members may leave.
  if v_role not in ('admin', 'member') then
    raise exception 'You are not allowed to leave this project';
  end if;

  -- Delete only the caller's membership.
  -- The task assignee foreign key sets their assignments to NULL.
  delete from public.project_members
  where project_id = p_project_id
    and user_id = v_user_id;
end;
$$;

-- Restrict RPC execution to authenticated users.
revoke all on function public.leave_project(uuid)
from public, anon, authenticated;

grant execute on function public.leave_project(uuid)
to authenticated;

commit;
