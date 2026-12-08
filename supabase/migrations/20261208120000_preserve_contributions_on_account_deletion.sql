-- ============================================================
-- TANAGHUM: Preserve project contributions after account deletion
-- Target: tanaghum-test ONLY
-- PostgreSQL 17 / Supabase
--
-- This migration changes database structure and trigger behavior.
-- It does NOT delete any account or user data.
-- ============================================================

begin;

-- ============================================================
-- 1. PROJECT-SCOPED CONTRIBUTOR HISTORY
-- ============================================================

create table public.project_member_history (
  id uuid primary key default gen_random_uuid(),

  project_id uuid not null
    references public.projects(id) on delete cascade,

  user_id uuid
    references public.profiles(id) on delete set null,

  full_name text not null
    check (length(trim(full_name)) > 0),

  created_at timestamptz not null default now(),

  constraint project_member_history_id_project_id_unique
    unique (id, project_id)
);

create unique index project_member_history_project_user_unique
  on public.project_member_history(project_id, user_id)
  where user_id is not null;

create index project_member_history_project_id_idx
  on public.project_member_history(project_id);

alter table public.project_member_history enable row level security;

create policy "Users can view contributor history in accessible projects"
on public.project_member_history
for select
to anon, authenticated
using (public.can_access_project(project_id));

grant select on public.project_member_history to anon, authenticated;
revoke insert, update, delete on public.project_member_history
from anon, authenticated;


-- ============================================================
-- 2. CONTRIBUTION REFERENCES
-- ============================================================

alter table public.tasks
  add column creator_history_id uuid;

alter table public.task_comments
  add column author_history_id uuid;


-- ============================================================
-- ============================================================
-- 3. BACKFILL EXISTING CONTRIBUTORS
-- ============================================================

-- Temporarily disable only the write-validation and updated_at
-- triggers during this internal migration backfill.
-- All foreign keys and notification triggers remain active.

alter table public.tasks
  disable trigger tasks_prepare_write;

alter table public.tasks
  disable trigger tasks_updated_at;

alter table public.task_comments
  disable trigger comments_prepare_write;

alter table public.task_comments
  disable trigger comments_updated_at;


insert into public.project_member_history (
  project_id,
  user_id,
  full_name
)
select
  contributors.project_id,
  contributors.user_id,
  coalesce(nullif(trim(p.full_name), ''), 'Former member')
from (
  select distinct t.project_id, t.created_by as user_id
  from public.tasks t
  where t.created_by is not null

  union

  select distinct t.project_id, c.user_id
  from public.task_comments c
  join public.tasks t on t.id = c.task_id
  where c.user_id is not null
) as contributors
join public.profiles p on p.id = contributors.user_id
on conflict (project_id, user_id) where user_id is not null
do update
set full_name = excluded.full_name;


update public.tasks t
set creator_history_id = h.id
from public.project_member_history h
where h.project_id = t.project_id
  and h.user_id = t.created_by
  and t.created_by is not null;


update public.task_comments c
set author_history_id = h.id
from public.tasks t,
     public.project_member_history h
where t.id = c.task_id
  and h.project_id = t.project_id
  and h.user_id = c.user_id
  and c.user_id is not null;


-- Restore all temporarily disabled triggers immediately.

alter table public.tasks
  enable trigger tasks_prepare_write;

alter table public.tasks
  enable trigger tasks_updated_at;

alter table public.task_comments
  enable trigger comments_prepare_write;

alter table public.task_comments
  enable trigger comments_updated_at;


-- 4. REPLACE ACCOUNT / CONTRIBUTOR FOREIGN KEYS
--    Locate the existing FK by its actual columns rather than
--    assuming PostgreSQL-generated constraint names.
-- ============================================================

do $$
declare
  v_constraint_name text;
begin
  select c.conname
  into v_constraint_name
  from pg_constraint c
  where c.contype = 'f'
    and c.conrelid = 'public.profiles'::regclass
    and c.confrelid = 'auth.users'::regclass
    and c.conkey = array[
      (select a.attnum
       from pg_attribute a
       where a.attrelid = 'public.profiles'::regclass
         and a.attname = 'id'
         and not a.attisdropped)
    ]::smallint[];

  if v_constraint_name is null then
    raise exception 'Could not locate profiles.id -> auth.users.id foreign key';
  end if;

  execute format(
    'alter table public.profiles drop constraint %I',
    v_constraint_name
  );
end;
$$;

alter table public.profiles
  add constraint profiles_id_auth_user_fk
  foreign key (id)
  references auth.users(id)
  on delete cascade;


do $$
declare
  v_constraint_name text;
begin
  select c.conname
  into v_constraint_name
  from pg_constraint c
  where c.contype = 'f'
    and c.conrelid = 'public.tasks'::regclass
    and c.confrelid = 'public.profiles'::regclass
    and c.conkey = array[
      (select a.attnum
       from pg_attribute a
       where a.attrelid = 'public.tasks'::regclass
         and a.attname = 'created_by'
         and not a.attisdropped)
    ]::smallint[];

  if v_constraint_name is null then
    raise exception 'Could not locate tasks.created_by -> profiles.id foreign key';
  end if;

  execute format(
    'alter table public.tasks drop constraint %I',
    v_constraint_name
  );
end;
$$;

alter table public.tasks
  alter column created_by drop not null;

alter table public.tasks
  add constraint tasks_created_by_profile_fk
  foreign key (created_by)
  references public.profiles(id)
  on delete set null;


do $$
declare
  v_constraint_name text;
begin
  select c.conname
  into v_constraint_name
  from pg_constraint c
  where c.contype = 'f'
    and c.conrelid = 'public.task_comments'::regclass
    and c.confrelid = 'public.profiles'::regclass
    and c.conkey = array[
      (select a.attnum
       from pg_attribute a
       where a.attrelid = 'public.task_comments'::regclass
         and a.attname = 'user_id'
         and not a.attisdropped)
    ]::smallint[];

  if v_constraint_name is null then
    raise exception 'Could not locate task_comments.user_id -> profiles.id foreign key';
  end if;

  execute format(
    'alter table public.task_comments drop constraint %I',
    v_constraint_name
  );
end;
$$;

alter table public.task_comments
  alter column user_id drop not null;

alter table public.task_comments
  add constraint task_comments_user_profile_fk
  foreign key (user_id)
  references public.profiles(id)
  on delete set null;


-- Contribution history must belong to the same project as its task.
alter table public.tasks
  add constraint tasks_creator_history_project_fk
  foreign key (creator_history_id, project_id)
  references public.project_member_history(id, project_id)
  on delete set null (creator_history_id);

alter table public.task_comments
  add constraint task_comments_author_history_fk
  foreign key (author_history_id)
  references public.project_member_history(id)
  on delete set null;

create index tasks_creator_history_id_idx
  on public.tasks(creator_history_id)
  where creator_history_id is not null;

create index task_comments_author_history_id_idx
  on public.task_comments(author_history_id)
  where author_history_id is not null;


-- ============================================================
-- 5. INTERNAL HISTORY UPSERT HELPER
-- ============================================================

create or replace function public.get_or_create_project_member_history(
  p_project_id uuid,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_history_id uuid;
begin
  if p_project_id is null or p_user_id is null then
    raise exception 'Project and contributor are required';
  end if;

  insert into public.project_member_history (
    project_id,
    user_id,
    full_name
  )
  select
    p_project_id,
    p.id,
    coalesce(nullif(trim(p.full_name), ''), 'Former member')
  from public.profiles p
  where p.id = p_user_id
  on conflict (project_id, user_id) where user_id is not null
  do update
    set full_name = excluded.full_name
  returning id into v_history_id;

  if v_history_id is null then
    raise exception 'Contributor profile was not found';
  end if;

  return v_history_id;
end;
$$;

revoke all on function public.get_or_create_project_member_history(uuid, uuid)
from public, anon, authenticated;


-- ============================================================
-- 6. TRUSTED TASK WRITE FUNCTION
--    Preserve the existing authorization rules while allowing
--    only FK-driven nullification during account/member deletion.
-- ============================================================

create or replace function public.prepare_task_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_is_manager boolean;
  v_creator_cleanup boolean;
  v_assignee_cleanup boolean;
begin
  v_user_id := (select auth.uid());

  if tg_op = 'INSERT' then
    if v_user_id is null then
      raise exception 'Authentication required';
    end if;

    -- The creator is always determined by the authenticated user.
    new.created_by := v_user_id;

    v_is_manager := public.has_project_role(
      new.project_id,
      array['owner', 'admin']::public.project_role[]
    );

    -- Regular members are automatically assigned their own tasks.
    if not v_is_manager then
      new.assignee_id := v_user_id;
    end if;

    new.creator_history_id :=
      public.get_or_create_project_member_history(
        new.project_id,
        new.created_by
      );

  else
    -- A task cannot be moved or have its creator/history changed
    -- through an ordinary update.
    if new.project_id is distinct from old.project_id
       or new.creator_history_id is distinct from old.creator_history_id then
      raise exception 'Task project and creator history cannot be changed';
    end if;

    if v_user_id is not null
       and new.created_by is distinct from old.created_by then
      raise exception 'Task creator cannot be changed';
    end if;

    if v_user_id is null then
      -- FK actions may only null the creator and/or an assignee whose
      -- project membership has already disappeared. No task content,
      -- status, priority, or project fields may change in this path.
      v_creator_cleanup :=
        new.created_by is null
        and old.created_by is not null
        and new.creator_history_id is not null
        and exists (
          select 1
          from public.project_member_history h
          where h.id = new.creator_history_id
            and h.project_id = new.project_id
            and (h.user_id is null or h.user_id = old.created_by)
        );

      v_assignee_cleanup :=
        new.assignee_id is null
        and old.assignee_id is not null
        and not exists (
          select 1
          from public.project_members pm
          where pm.project_id = old.project_id
            and pm.user_id = old.assignee_id
        );

      if (new.created_by is distinct from old.created_by
          and not v_creator_cleanup)
         or (new.assignee_id is distinct from old.assignee_id
             and not v_assignee_cleanup)
         or new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.status is distinct from old.status
         or new.priority is distinct from old.priority then
        raise exception 'Only internal account-deletion reference cleanup is allowed';
      end if;

      if not v_creator_cleanup and not v_assignee_cleanup then
        raise exception 'Unauthenticated task update is not allowed';
      end if;

      return new;
    end if;

    v_is_manager := public.has_project_role(
      new.project_id,
      array['owner', 'admin']::public.project_role[]
    );

    if not v_is_manager then
      -- Assignment changes are forbidden, except when the previous
      -- assignee has already been removed from this project.
      if new.assignee_id is distinct from old.assignee_id then
        if new.assignee_id is not null
           or exists (
             select 1
             from public.project_members pm
             where pm.project_id = old.project_id
               and pm.user_id = old.assignee_id
           ) then
          raise exception 'Only project managers can change task assignment';
        end if;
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


-- ============================================================
-- 7. TRUSTED COMMENT WRITE FUNCTION
-- ============================================================

create or replace function public.prepare_comment_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_project_id uuid;
begin
  v_user_id := (select auth.uid());

  if tg_op = 'INSERT' then
    if v_user_id is null then
      raise exception 'Authentication required';
    end if;

    new.user_id := v_user_id;

    select t.project_id
    into v_project_id
    from public.tasks t
    where t.id = new.task_id;

    if not found then
      raise exception 'Task not found';
    end if;

    new.author_history_id :=
      public.get_or_create_project_member_history(
        v_project_id,
        new.user_id
      );

  else
    if new.task_id is distinct from old.task_id
       or new.author_history_id is distinct from old.author_history_id then
      raise exception 'Comment task and author history cannot be changed';
    end if;

    if new.user_id is distinct from old.user_id then
      if v_user_id is null
         and old.user_id is not null
         and new.user_id is null
         and new.content is not distinct from old.content
         and new.author_history_id is not null
         and exists (
           select 1
           from public.tasks t
           join public.project_member_history h
             on h.id = new.author_history_id
            and h.project_id = t.project_id
           where t.id = new.task_id
             and (h.user_id is null or h.user_id = old.user_id)
         ) then
        return new;
      end if;

      raise exception 'Comment author cannot be changed';
    end if;
  end if;

  return new;
end;
$$;


-- ============================================================
-- 8. HISTORY CLEANUP WHEN THE LAST CONTRIBUTION IS DELETED
-- ============================================================

create or replace function public.cleanup_project_member_history(
  p_history_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locked_history_id uuid;
begin
  if p_history_id is null then
    return;
  end if;

  -- Serialize cleanup with concurrent contribution inserts that
  -- reference the same history row.
  select h.id
  into v_locked_history_id
  from public.project_member_history h
  where h.id = p_history_id
  for update;

  if not found then
    return;
  end if;

  delete from public.project_member_history h
  where h.id = p_history_id
    and not exists (
      select 1
      from public.tasks t
      where t.creator_history_id = h.id
    )
    and not exists (
      select 1
      from public.task_comments c
      where c.author_history_id = h.id
    );
end;
$$;

create or replace function public.cleanup_deleted_task_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.cleanup_project_member_history(old.creator_history_id);
  return old;
end;
$$;

create or replace function public.cleanup_deleted_comment_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.cleanup_project_member_history(old.author_history_id);
  return old;
end;
$$;

create trigger tasks_cleanup_creator_history
after delete on public.tasks
for each row
execute function public.cleanup_deleted_task_history();

create trigger comments_cleanup_author_history
after delete on public.task_comments
for each row
execute function public.cleanup_deleted_comment_history();

revoke all on function public.cleanup_project_member_history(uuid)
from public, anon, authenticated;
revoke all on function public.cleanup_deleted_task_history()
from public, anon, authenticated;
revoke all on function public.cleanup_deleted_comment_history()
from public, anon, authenticated;


-- ============================================================
-- 9. SNAPSHOT THE LATEST DISPLAY NAME BEFORE PROFILE DELETION
-- ============================================================

create or replace function public.snapshot_project_member_history_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.project_member_history h
  set full_name = coalesce(
    nullif(trim(old.full_name), ''),
    'Former member'
  )
  where h.user_id = old.id;

  return old;
end;
$$;

create trigger profiles_snapshot_contributor_history_name
before delete on public.profiles
for each row
execute function public.snapshot_project_member_history_name();

revoke all on function public.snapshot_project_member_history_name()
from public, anon, authenticated;


-- ============================================================
-- 10. MEMBERSHIP-REMOVAL NOTIFICATIONS DURING ACCOUNT DELETION
-- ============================================================

-- A profile may already have been removed when its project memberships
-- are deleted by FK cascade. In that case there is no valid notification
-- recipient. Keep notifications for the remaining task creators.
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
  join public.profiles recipient_profile
    on recipient_profile.id = t.created_by
  where t.project_id = old.project_id
    and t.assignee_id = old.user_id
    and t.created_by is not null
    and t.created_by is distinct from old.user_id
    and t.created_by is distinct from (select auth.uid());

  return old;
end;
$$;


-- ============================================================
-- 11. DO NOT NOTIFY A PROFILE THAT HAS ALREADY BEEN DELETED
--     Ordinary project-leave notifications remain unchanged.
-- ============================================================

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
  and exists (
    select 1
    from public.profiles profile
    where profile.id = old.user_id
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


-- ============================================================
-- 12. FUNCTION PRIVILEGES
-- ============================================================

revoke all on function public.prepare_task_write()
from public, anon, authenticated;

revoke all on function public.prepare_comment_write()
from public, anon, authenticated;

revoke all on function public.notify_project_member_removed()
from public, anon, authenticated;

revoke all on function public.notify_task_creators_before_member_removal()
from public, anon, authenticated;

commit;
