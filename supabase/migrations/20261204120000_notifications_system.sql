
begin;

-- ============================================================
-- TANAGHUM: NOTIFICATIONS SYSTEM
-- Persistent notifications + trusted database event triggers
-- ============================================================


-- ============================================================
-- 1. PROJECT MEMBERSHIP NOTIFICATIONS
-- ============================================================

-- Notify the newly added member only.
-- Project creation is excluded because the creator is added
-- as the initial owner and must not notify themselves.

create or replace function public.notify_project_member_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is distinct from (select auth.uid()) then
    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id
    )
    values (
      new.user_id,
      'project_member_added',
      jsonb_build_object(
        'actor_id', (select auth.uid())
      ),
      new.project_id
    );
  end if;

  return new;
end;
$$;


-- Notify the removed member only.
-- Do not create notifications when the whole project is deleted.

create or replace function public.notify_project_member_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.projects p
    where p.id = old.project_id
  )
  and old.user_id is distinct from (select auth.uid()) then
    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id
    )
    values (
      old.user_id,
      'project_member_removed',
      jsonb_build_object(
        'actor_id', (select auth.uid())
      ),
      old.project_id
    );
  end if;

  return old;
end;
$$;


-- Role changes notify the affected member.
-- Ownership transfer intentionally produces two notifications:
-- one for the previous owner and one for the new owner.

create or replace function public.notify_project_member_role_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id
    )
    values (
      new.user_id,
      'project_member_role_changed',
      jsonb_build_object(
        'actor_id', (select auth.uid()),
        'old_role', old.role,
        'new_role', new.role
      ),
      new.project_id
    );
  end if;

  return new;
end;
$$;


-- ============================================================
-- 2. TASK UNASSIGNMENT CAUSED BY MEMBER REMOVAL
-- ============================================================

-- Run BEFORE the membership row is deleted.
-- At this point, the task assignee relationship still exists.
-- Notify each task creator, excluding the removed user.
--
-- The FK subsequently sets tasks.assignee_id to NULL.
-- The task update trigger below detects that the membership
-- no longer exists and avoids sending a duplicate notification.

create or replace function public.notify_task_creators_before_member_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.projects p
    where p.id = old.project_id
  ) then
    return old;
  end if;

  insert into public.notifications (
    recipient_id,
    type,
    payload,
    project_id,
    task_id
  )
  select
    t.created_by,
    'task_unassigned',
    jsonb_build_object(
      'actor_id', (select auth.uid()),
      'reason', 'assignee_removed_from_project'
    ),
    t.project_id,
    t.id
  from public.tasks t
  where t.project_id = old.project_id
    and t.assignee_id = old.user_id
    and t.created_by is distinct from old.user_id
    and t.created_by is distinct from (select auth.uid());

  return old;
end;
$$;


-- ============================================================
-- 3. TASK CHANGE NOTIFICATIONS
-- ============================================================

create or replace function public.notify_task_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid;
begin
  v_actor_id := (select auth.uid());

  -- Assignment: notify the new assignee only.
  if new.assignee_id is distinct from old.assignee_id
     and new.assignee_id is not null
     and new.assignee_id is distinct from v_actor_id then

    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id,
      task_id
    )
    values (
      new.assignee_id,
      'task_assigned',
      jsonb_build_object(
        'actor_id', v_actor_id
      ),
      new.project_id,
      new.id
    );
  end if;


  -- Explicit unassignment:
  -- Notify the task creator only if the old assignee is still
  -- a project member. If the membership was deleted, the
  -- BEFORE DELETE membership trigger already handled it.

  if old.assignee_id is not null
     and new.assignee_id is null
     and exists (
       select 1
       from public.project_members pm
       where pm.project_id = old.project_id
         and pm.user_id = old.assignee_id
     )
     and new.created_by is distinct from v_actor_id then

    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id,
      task_id
    )
    values (
      new.created_by,
      'task_unassigned',
      jsonb_build_object(
        'actor_id', v_actor_id,
        'reason', 'explicit_unassignment'
      ),
      new.project_id,
      new.id
    );
  end if;


  -- Status change: notify creator and current assignee,
  -- excluding the person who performed the change.

  if new.status is distinct from old.status then
    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id,
      task_id
    )
    select distinct
      recipients.recipient_id,
      'task_status_changed',
      jsonb_build_object(
        'actor_id', v_actor_id,
        'old_status', old.status,
        'new_status', new.status
      ),
      new.project_id,
      new.id
    from (
      values
        (new.created_by),
        (new.assignee_id)
    ) as recipients(recipient_id)
    where recipients.recipient_id is not null
      and recipients.recipient_id is distinct from v_actor_id;
  end if;


  -- Details change: only title, description, or priority.
  -- updated_at alone must never generate a notification.

  if new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.priority is distinct from old.priority then

    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id,
      task_id
    )
    select distinct
      recipients.recipient_id,
      'task_updated',
      jsonb_build_object(
        'actor_id', v_actor_id,
        'changed_fields',
        to_jsonb(array_remove(
          array[
            case
              when new.title is distinct from old.title
              then 'title'
            end,
            case
              when new.description is distinct from old.description
              then 'description'
            end,
            case
              when new.priority is distinct from old.priority
              then 'priority'
            end
          ]::text[],
          null
        ))
      ),
      new.project_id,
      new.id
    from (
      values
        (new.created_by),
        (new.assignee_id)
    ) as recipients(recipient_id)
    where recipients.recipient_id is not null
      and recipients.recipient_id is distinct from v_actor_id;
  end if;

  return new;
end;
$$;


-- ============================================================
-- 4. TASK COMMENT NOTIFICATIONS
-- ============================================================

-- New comments notify the task creator and current assignee.
-- The comment author is excluded.
-- Editing and deleting comments do not generate notifications.

create or replace function public.notify_task_comment_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_task_creator_id uuid;
  v_assignee_id uuid;
begin
  select
    t.project_id,
    t.created_by,
    t.assignee_id
  into
    v_project_id,
    v_task_creator_id,
    v_assignee_id
  from public.tasks t
  where t.id = new.task_id;

  if not found then
    return new;
  end if;

  insert into public.notifications (
    recipient_id,
    type,
    payload,
    project_id,
    task_id
  )
  select distinct
    recipients.recipient_id,
    'task_comment_created',
    jsonb_build_object(
      'actor_id', new.user_id,
      'comment_id', new.id
    ),
    v_project_id,
    new.task_id
  from (
    values
      (v_task_creator_id),
      (v_assignee_id)
  ) as recipients(recipient_id)
  where recipients.recipient_id is not null
    and recipients.recipient_id is distinct from new.user_id;

  return new;
end;
$$;


-- ============================================================
-- 5. CREATE EVENT TRIGGERS
-- ============================================================

create trigger notifications_project_member_added
after insert on public.project_members
for each row
execute function public.notify_project_member_added();


create trigger notifications_project_member_removed_before
before delete on public.project_members
for each row
execute function public.notify_task_creators_before_member_removal();


create trigger notifications_project_member_removed
after delete on public.project_members
for each row
execute function public.notify_project_member_removed();


create trigger notifications_project_member_role_changed
after update of role on public.project_members
for each row
when (old.role is distinct from new.role)
execute function public.notify_project_member_role_changed();


create trigger notifications_task_changes
after update on public.tasks
for each row
execute function public.notify_task_changes();


create trigger notifications_task_comment_created
after insert on public.task_comments
for each row
execute function public.notify_task_comment_created();


-- ============================================================
-- 6. FUNCTION PRIVILEGES
-- ============================================================

revoke all on function public.notify_project_member_added()
from public, anon, authenticated;

revoke all on function public.notify_project_member_removed()
from public, anon, authenticated;

revoke all on function public.notify_project_member_role_changed()
from public, anon, authenticated;

revoke all on function public.notify_task_creators_before_member_removal()
from public, anon, authenticated;

revoke all on function public.notify_task_changes()
from public, anon, authenticated;

revoke all on function public.notify_task_comment_created()
from public, anon, authenticated;


-- ============================================================
-- 7. ENABLE REALTIME FOR NOTIFICATIONS
-- ============================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime
      add table public.notifications;
  end if;
end;
$$;


commit;
