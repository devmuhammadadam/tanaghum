begin;

-- Only the project owner may permanently delete a project.
-- Project admins retain update permissions but cannot delete.

create or replace function public.delete_project(
  p_project_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.projects p
  where p.id = p_project_id
    and public.has_project_role(
      p.id,
      array['owner']::public.project_role[]
    );

  if not found then
    raise exception 'Project not found or insufficient permissions';
  end if;
end;
$$;

revoke all on function public.delete_project(uuid)
from public, anon, authenticated;

grant execute on function public.delete_project(uuid)
to authenticated;

commit;
