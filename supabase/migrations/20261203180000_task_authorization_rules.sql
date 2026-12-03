-- ============================================================
-- Task authorization rules
-- ============================================================
-- Managers can update every task and manage its assignee.
-- Regular members can update/delete only tasks they created.
-- Regular members are automatically assigned their own tasks.
-- ============================================================

-- 1. Enforce task creator and assignee rules at database level.

create or replace function public.prepare_task_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_is_manager boolean;
begin
  v_user_id := (select auth.uid());

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_is_manager := public.has_project_role(
    new.project_id,
    array['owner', 'admin']::public.project_role[]
  );

  if tg_op = 'INSERT' then
    -- The creator is always determined by the authenticated user.
    new.created_by := v_user_id;

    -- Regular members automatically become their task's assignee.
    if not v_is_manager then
      new.assignee_id := v_user_id;
    end if;

  else
    -- A task cannot be moved to another project or have its creator changed.
    if new.project_id is distinct from old.project_id
       or new.created_by is distinct from old.created_by then
      raise exception 'Task project and creator cannot be changed';
    end if;

    -- Only managers can change task assignment.
    if new.assignee_id is distinct from old.assignee_id
       and not v_is_manager then
      raise exception 'Only project managers can change task assignment';
    end if;
  end if;

  -- The assignee must belong to the same project.
  if new.assignee_id is not null
     and not exists (
       select 1
       from public.project_members pm
       where pm.project_id = new.project_id
         and pm.user_id = new.assignee_id
     ) then
    raise exception 'Assignee must be a member of this project';
  end if;

  return new;
end;
$$;


-- 2. Regular members can update only tasks they created.
--    Being the assignee alone does not grant edit permission.

drop policy if exists tasks_update_authorized on public.tasks;

create policy tasks_update_authorized
on public.tasks
for update
to authenticated
using (
  public.has_project_role(
    project_id,
    array['owner', 'admin']::public.project_role[]
  )
  or (
    public.is_project_member(project_id)
    and created_by = (select auth.uid())
  )
)
with check (
  public.has_project_role(
    project_id,
    array['owner', 'admin']::public.project_role[]
  )
  or (
    public.is_project_member(project_id)
    and created_by = (select auth.uid())
  )
);
