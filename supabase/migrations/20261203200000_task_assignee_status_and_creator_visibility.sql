-- ============================================================
-- Task assignee status updates and creator profile visibility
-- ============================================================

-- 1. Enforce field-level task permissions in the database.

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

    -- Regular members are automatically assigned their own tasks.
    if not v_is_manager then
      new.assignee_id := v_user_id;
    end if;

  else
    -- A task cannot be moved or have its creator changed.
    if new.project_id is distinct from old.project_id
       or new.created_by is distinct from old.created_by then
      raise exception 'Task project and creator cannot be changed';
    end if;

    if not v_is_manager then
      -- Only managers may change task assignment.
      if new.assignee_id is distinct from old.assignee_id then
        raise exception 'Only project managers can change task assignment';
      end if;

      -- The creator may edit task details.
      -- The assignee, if not also the creator, may change status only.
      if old.created_by = v_user_id then
        null;
      elsif old.assignee_id = v_user_id then
        if new.title is distinct from old.title
           or new.description is distinct from old.description
           or new.priority is distinct from old.priority then
          raise exception 'Assignees can only change task status';
        end if;
      else
        raise exception 'You are not allowed to update this task';
      end if;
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


-- 2. Allow creators and assignees to pass the UPDATE row policy.
--    The trigger above restricts assignees to status-only updates.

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
    and (
      created_by = (select auth.uid())
      or assignee_id = (select auth.uid())
    )
  )
)
with check (
  public.has_project_role(
    project_id,
    array['owner', 'admin']::public.project_role[]
  )
  or (
    public.is_project_member(project_id)
    and (
      created_by = (select auth.uid())
      or assignee_id = (select auth.uid())
    )
  )
);


-- 3. Allow viewing a task creator's basic profile when the task's
--    project is visible to the current user.
--    Column-level grants still prevent reading profile emails.

create or replace function public.can_view_profile(
  p_profile_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_profile_id = (select auth.uid())

    or exists (
      select 1
      from public.project_members target_member
      join public.projects p
        on p.id = target_member.project_id
      where target_member.user_id = p_profile_id
        and (
          p.visibility = 'public'::public.project_visibility
          or exists (
            select 1
            from public.project_members viewer_member
            where viewer_member.project_id = p.id
              and viewer_member.user_id = (select auth.uid())
          )
        )
    )

    or exists (
      select 1
      from public.tasks t
      where t.created_by = p_profile_id
        and public.can_access_project(t.project_id)
    );
$$;
