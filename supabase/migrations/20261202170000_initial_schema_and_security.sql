
-- ============================================================
-- TANAGHUM | Initial Database Schema & Security
-- PostgreSQL 17 / Supabase
--
-- Initial migration.
-- ============================================================

begin;


-- ============================================================
-- 1. ENUM TYPES
-- ============================================================

create type public.project_visibility
  as enum ('public', 'private');

create type public.project_role
  as enum ('owner', 'admin', 'member');

create type public.task_status
  as enum ('todo', 'in_progress', 'done');

create type public.task_priority
  as enum ('low', 'medium', 'high');


-- ============================================================
-- 2. TABLES
-- ============================================================

create table public.profiles (
  id uuid primary key
    references auth.users(id) on delete restrict,

  email text not null unique,
  full_name text,
  avatar_url text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


create table public.projects (
  id uuid primary key default gen_random_uuid(),

  name text not null
    check (length(trim(name)) > 0),

  description text,

  owner_id uuid not null
    references public.profiles(id) on delete restrict,

  visibility public.project_visibility not null
    default 'public',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


create table public.project_members (
  project_id uuid not null
    references public.projects(id) on delete cascade,

  user_id uuid not null
    references public.profiles(id) on delete cascade,

  role public.project_role not null default 'member',

  created_at timestamptz not null default now(),

  primary key (project_id, user_id)
);


create table public.tasks (
  id uuid primary key default gen_random_uuid(),

  project_id uuid not null
    references public.projects(id) on delete cascade,

  title text not null
    check (length(trim(title)) > 0),

  description text,

  created_by uuid not null
    references public.profiles(id) on delete restrict,

  assignee_id uuid,

  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tasks_id_project_id_unique
    unique (id, project_id),

  constraint tasks_assignee_project_member_fk
    foreign key (project_id, assignee_id)
    references public.project_members(project_id, user_id)
    on delete set null (assignee_id)
);


create table public.task_comments (
  id uuid primary key default gen_random_uuid(),

  task_id uuid not null
    references public.tasks(id) on delete cascade,

  user_id uuid not null
    references public.profiles(id) on delete restrict,

  content text not null
    check (length(trim(content)) > 0),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


create table public.notifications (
  id uuid primary key default gen_random_uuid(),

  recipient_id uuid not null
    references public.profiles(id) on delete cascade,

  -- Event keys remain text until the notification event
  -- catalogue is formally defined.
  type text not null
    check (length(trim(type)) > 0),

  payload jsonb not null default '{}'::jsonb,

  project_id uuid
    references public.projects(id) on delete set null,

  task_id uuid
    references public.tasks(id) on delete set null,

  read_at timestamptz,
  created_at timestamptz not null default now(),

  -- When both IDs are supplied, they must refer to the
  -- same project/task pair.
  --
  -- The composite FK uses MATCH SIMPLE: when project_id
  -- becomes NULL after project deletion, the FK does not
  -- block the deletion. The task FK independently clears
  -- task_id when the task is deleted.
  constraint notifications_task_project_fk
    foreign key (task_id, project_id)
    references public.tasks(id, project_id)
);


-- ============================================================
-- 3. INDEXES
-- ============================================================

create index project_members_user_id_idx
  on public.project_members(user_id);

create index projects_owner_id_idx
  on public.projects(owner_id);

create index projects_visibility_idx
  on public.projects(visibility);

create index tasks_project_status_idx
  on public.tasks(project_id, status);

create index tasks_project_priority_idx
  on public.tasks(project_id, priority);

create index tasks_assignee_idx
  on public.tasks(assignee_id)
  where assignee_id is not null;

create index tasks_created_by_idx
  on public.tasks(created_by);

create index task_comments_task_created_idx
  on public.task_comments(task_id, created_at);

create index task_comments_user_id_idx
  on public.task_comments(user_id);

create index notifications_recipient_created_idx
  on public.notifications(recipient_id, created_at desc);

create index notifications_unread_idx
  on public.notifications(recipient_id, created_at desc)
  where read_at is null;

create index notifications_project_id_idx
  on public.notifications(project_id)
  where project_id is not null;

create index notifications_task_id_idx
  on public.notifications(task_id)
  where task_id is not null;


-- ============================================================
-- 4. UPDATED_AT TRIGGER
-- ============================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


create trigger profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();


create trigger projects_updated_at
before update on public.projects
for each row
execute function public.set_updated_at();


create trigger tasks_updated_at
before update on public.tasks
for each row
execute function public.set_updated_at();


create trigger comments_updated_at
before update on public.task_comments
for each row
execute function public.set_updated_at();


-- ============================================================
-- 5. AUTH PROFILE SYNCHRONIZATION
-- ============================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then
    raise exception 'Tanaghum requires an email address';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url
  )
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(
      excluded.full_name,
      public.profiles.full_name
    ),
    avatar_url = coalesce(
      excluded.avatar_url,
      public.profiles.avatar_url
    );

  return new;
end;
$$;


create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();


create trigger on_auth_user_updated
after update of email, raw_user_meta_data
on auth.users
for each row
execute function public.handle_new_auth_user();


-- ============================================================
-- 6. SECURITY HELPERS
-- ============================================================

create or replace function public.is_project_member(
  p_project_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = (select auth.uid())
  );
$$;


create or replace function public.has_project_role(
  p_project_id uuid,
  p_roles public.project_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = (select auth.uid())
      and pm.role = any(p_roles)
  );
$$;


create or replace function public.can_access_project(
  p_project_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.visibility = 'public'::public.project_visibility
        or exists (
          select 1
          from public.project_members pm
          where pm.project_id = p.id
            and pm.user_id = (select auth.uid())
        )
      )
  );
$$;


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
    );
$$;


create or replace function public.get_my_profile_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.email
  from public.profiles p
  where p.id = (select auth.uid());
$$;


-- ============================================================
-- 7. TRUSTED TASK AND COMMENT IDENTITY
-- ============================================================

create or replace function public.prepare_task_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is null then
      raise exception 'Authentication required';
    end if;

    new.created_by := (select auth.uid());

  else
    if new.project_id is distinct from old.project_id
       or new.created_by is distinct from old.created_by then
      raise exception 'Task project and creator cannot be changed';
    end if;
  end if;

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


create trigger tasks_prepare_write
before insert or update on public.tasks
for each row
execute function public.prepare_task_write();


create or replace function public.prepare_comment_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is null then
      raise exception 'Authentication required';
    end if;

    new.user_id := (select auth.uid());

  elsif new.user_id is distinct from old.user_id
        or new.task_id is distinct from old.task_id then
    raise exception 'Comment author and task cannot be changed';
  end if;

  return new;
end;
$$;


create trigger comments_prepare_write
before insert or update on public.task_comments
for each row
execute function public.prepare_comment_write();


-- ============================================================
-- 8. PROJECT OWNERSHIP INVARIANT
--
-- Every existing project must have exactly one owner-role
-- membership, and that membership must match projects.owner_id.
--
-- Deferred constraint triggers allow atomic ownership transfer.
-- ============================================================

create or replace function public.assert_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_ids uuid[];
  v_project_id uuid;
  v_owner_id uuid;
begin
  if tg_table_name = 'projects' then

    if tg_op = 'DELETE' then
      return null;
    end if;

    v_project_ids := array[new.id];

  elsif tg_op = 'INSERT' then

    v_project_ids := array[new.project_id];

  elsif tg_op = 'DELETE' then

    v_project_ids := array[old.project_id];

  else

    if old.project_id is distinct from new.project_id then
      v_project_ids := array[
        old.project_id,
        new.project_id
      ];
    else
      v_project_ids := array[new.project_id];
    end if;

  end if;

  foreach v_project_id in array v_project_ids
  loop

    select p.owner_id
    into v_owner_id
    from public.projects p
    where p.id = v_project_id;

    -- The project may have been deleted in this transaction.
    if not found then
      continue;
    end if;

    -- The project owner must have an owner membership.
    if not exists (
      select 1
      from public.project_members pm
      where pm.project_id = v_project_id
        and pm.user_id = v_owner_id
        and pm.role = 'owner'::public.project_role
    ) then
      raise exception
        'Project owner must have owner membership';
    end if;

    -- No other member may hold the owner role.
    if exists (
      select 1
      from public.project_members pm
      where pm.project_id = v_project_id
        and pm.role = 'owner'::public.project_role
        and pm.user_id <> v_owner_id
    ) then
      raise exception
        'A project can have only one owner';
    end if;

  end loop;

  return null;
end;
$$;


create constraint trigger projects_owner_check
after insert or update of owner_id or delete
on public.projects
deferrable initially deferred
for each row
execute function public.assert_project_owner_membership();


create constraint trigger members_owner_check
after insert or update or delete
on public.project_members
deferrable initially deferred
for each row
execute function public.assert_project_owner_membership();


-- ============================================================
-- 9. ATOMIC PROJECT CREATION
-- ============================================================

create or replace function public.create_project(
  p_name text,
  p_description text default null,
  p_visibility public.project_visibility default 'public'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_project_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'Project name is required';
  end if;

  insert into public.projects (
    name,
    description,
    owner_id,
    visibility
  )
  values (
    trim(p_name),
    p_description,
    v_user_id,
    coalesce(
      p_visibility,
      'public'::public.project_visibility
    )
  )
  returning id into v_project_id;

  insert into public.project_members (
    project_id,
    user_id,
    role
  )
  values (
    v_project_id,
    v_user_id,
    'owner'
  );

  return v_project_id;
end;
$$;


-- ============================================================
-- 10. MEMBER INVITATION AND MANAGEMENT
-- ============================================================

create or replace function public.find_project_invite_candidate(
  p_project_id uuid,
  p_email text
)
returns table (
  user_id uuid,
  email text,
  full_name text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_email is null or length(trim(p_email)) = 0 then
    raise exception 'Email address is required';
  end if;

  if not public.has_project_role(
    p_project_id,
    array['owner', 'admin']::public.project_role[]
  ) then
    raise exception
      'Not authorized to invite project members';
  end if;

  return query
  select
    p.id,
    p.email,
    p.full_name
  from public.profiles p
  where lower(p.email) = lower(trim(p_email))
    and not exists (
      select 1
      from public.project_members pm
      where pm.project_id = p_project_id
        and pm.user_id = p.id
    );
end;
$$;


create or replace function public.add_project_member(
  p_project_id uuid,
  p_user_id uuid,
  p_role public.project_role default 'member'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role public.project_role;
begin
  -- Serialize membership changes and ownership transfers.
  perform 1
  from public.projects
  where id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  select pm.role
  into v_caller_role
  from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = (select auth.uid());

  if v_caller_role is null
     or v_caller_role not in ('owner', 'admin') then
    raise exception 'Not authorized to add members';
  end if;

  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  if p_role is null then
    raise exception 'Member role is required';
  end if;

  if p_role = 'owner' then
    raise exception
      'Use ownership transfer to assign owner';
  end if;

  if p_role = 'admin'
     and v_caller_role <> 'owner' then
    raise exception
      'Only owner can assign admin role';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
  ) then
    raise exception 'User profile does not exist';
  end if;

  insert into public.project_members (
    project_id,
    user_id,
    role
  )
  values (
    p_project_id,
    p_user_id,
    p_role
  );
end;
$$;


create or replace function public.remove_project_member(
  p_project_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role public.project_role;
  v_target_role public.project_role;
begin
  -- Serialize membership changes and ownership transfers.
  perform 1
  from public.projects
  where id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  select pm.role
  into v_caller_role
  from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = (select auth.uid());

  select pm.role
  into v_target_role
  from public.project_members pm
  where pm.project_id = p_project_id
    and pm.user_id = p_user_id;

  if v_caller_role is null
     or v_caller_role not in ('owner', 'admin') then
    raise exception 'Not authorized to remove members';
  end if;

  if v_target_role is null then
    raise exception 'Member not found';
  end if;

  if v_target_role = 'owner' then
    raise exception
      'Transfer ownership before removing owner';
  end if;

  if v_caller_role = 'admin'
     and v_target_role <> 'member' then
    raise exception
      'Admins can only remove members';
  end if;

  delete from public.project_members
  where project_id = p_project_id
    and user_id = p_user_id;
end;
$$;


-- ============================================================
-- 11. ATOMIC OWNERSHIP TRANSFER
-- ============================================================

create or replace function public.transfer_project_ownership(
  p_project_id uuid,
  p_new_owner_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_owner_id uuid;
begin
  select p.owner_id
  into v_current_owner_id
  from public.projects p
  where p.id = p_project_id
  for update;

  if v_current_owner_id is null then
    raise exception 'Project not found';
  end if;

  if (select auth.uid()) is null
     or v_current_owner_id <> (select auth.uid()) then
    raise exception
      'Only current owner can transfer ownership';
  end if;

  if p_new_owner_id is null
     or p_new_owner_id = v_current_owner_id then
    raise exception
      'Select a different project member as the new owner';
  end if;

  if not exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = p_new_owner_id
  ) then
    raise exception
      'New owner must already be a project member';
  end if;

  update public.project_members
  set role = 'admin'
  where project_id = p_project_id
    and user_id = v_current_owner_id;

  update public.project_members
  set role = 'owner'
  where project_id = p_project_id
    and user_id = p_new_owner_id;

  update public.projects
  set owner_id = p_new_owner_id
  where id = p_project_id;
end;
$$;


-- ============================================================
-- 12. ENABLE ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.notifications enable row level security;


-- ============================================================
-- 13. PROFILES POLICIES
-- ============================================================

create policy profiles_select_accessible
on public.profiles
for select
to anon, authenticated
using (
  public.can_view_profile(id)
);


create policy profiles_update_own
on public.profiles
for update
to authenticated
using (
  id = (select auth.uid())
)
with check (
  id = (select auth.uid())
);


-- ============================================================
-- 14. PROJECT POLICIES
-- ============================================================

create policy projects_select_visible
on public.projects
for select
to anon, authenticated
using (
  visibility = 'public'::public.project_visibility
  or public.is_project_member(id)
);


create policy projects_update_owner_admin
on public.projects
for update
to authenticated
using (
  public.has_project_role(
    id,
    array['owner', 'admin']::public.project_role[]
  )
)
with check (
  public.has_project_role(
    id,
    array['owner', 'admin']::public.project_role[]
  )
);


-- ============================================================
-- 15. PROJECT MEMBERS POLICIES
-- ============================================================

create policy project_members_select_visible
on public.project_members
for select
to anon, authenticated
using (
  public.can_access_project(project_id)
);


-- ============================================================
-- 16. TASK POLICIES
-- ============================================================

create policy tasks_select_accessible
on public.tasks
for select
to anon, authenticated
using (
  public.can_access_project(project_id)
);


create policy tasks_insert_members
on public.tasks
for insert
to authenticated
with check (
  public.is_project_member(project_id)
  and created_by = (select auth.uid())
);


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


create policy tasks_delete_authorized
on public.tasks
for delete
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
);


-- ============================================================
-- 17. COMMENT POLICIES
-- ============================================================

create policy comments_select_accessible
on public.task_comments
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.can_access_project(t.project_id)
  )
);


create policy comments_insert_members
on public.task_comments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
);


create policy comments_update_own
on public.task_comments
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
)
with check (
  user_id = (select auth.uid())
);


create policy comments_delete_authorized
on public.task_comments
for delete
to authenticated
using (
  (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.tasks t
      where t.id = task_id
        and public.is_project_member(t.project_id)
    )
  )
  or exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.has_project_role(
        t.project_id,
        array['owner', 'admin']::public.project_role[]
      )
  )
);


-- ============================================================
-- 18. NOTIFICATION POLICIES
-- ============================================================

create policy notifications_select_own
on public.notifications
for select
to authenticated
using (
  recipient_id = (select auth.uid())
);


create policy notifications_update_own
on public.notifications
for update
to authenticated
using (
  recipient_id = (select auth.uid())
)
with check (
  recipient_id = (select auth.uid())
);


-- ============================================================
-- 19. TABLE PRIVILEGES
-- ============================================================

-- Remove inherited/default access from API roles and PUBLIC.
-- service_role is intentionally handled separately.

revoke all on public.profiles,
  public.projects,
  public.project_members,
  public.tasks,
  public.task_comments,
  public.notifications
from public, anon, authenticated;


-- Profiles

grant select (
  id,
  full_name,
  avatar_url,
  created_at,
  updated_at
)
on public.profiles
to anon, authenticated;

grant update (
  full_name,
  avatar_url
)
on public.profiles
to authenticated;


-- Projects and memberships

grant select
on public.projects,
   public.project_members
to anon, authenticated;

grant update (
  name,
  description,
  visibility
)
on public.projects
to authenticated;


-- Tasks

grant select
on public.tasks
to anon, authenticated;

grant insert (
  project_id,
  title,
  description,
  assignee_id,
  status,
  priority
)
on public.tasks
to authenticated;

grant update (
  title,
  description,
  assignee_id,
  status,
  priority
)
on public.tasks
to authenticated;

grant delete
on public.tasks
to authenticated;


-- Comments

grant select
on public.task_comments
to anon, authenticated;

grant insert (
  task_id,
  content
)
on public.task_comments
to authenticated;

grant update (
  content
)
on public.task_comments
to authenticated;

grant delete
on public.task_comments
to authenticated;


-- Notifications

grant select
on public.notifications
to authenticated;

grant update (
  read_at
)
on public.notifications
to authenticated;

-- Notification creation is reserved for trusted server-side code.
-- Never expose the service_role key in the browser.
grant insert
on public.notifications
to service_role;


-- ============================================================
-- 20. FUNCTION PRIVILEGES
-- ============================================================

-- Revoke default PUBLIC execution from trigger functions.

revoke all on function public.set_updated_at()
from public;

revoke all on function public.handle_new_auth_user()
from public;

revoke all on function public.prepare_task_write()
from public;

revoke all on function public.prepare_comment_write()
from public;

revoke all on function public.assert_project_owner_membership()
from public;


-- Revoke default PUBLIC execution from security helpers.

revoke all on function public.is_project_member(uuid)
from public;

revoke all on function public.has_project_role(
  uuid,
  public.project_role[]
)
from public;

revoke all on function public.can_access_project(uuid)
from public;

revoke all on function public.can_view_profile(uuid)
from public;

revoke all on function public.get_my_profile_email()
from public;


-- Revoke default PUBLIC execution from RPC functions.

revoke all on function public.create_project(
  text,
  text,
  public.project_visibility
)
from public;

revoke all on function public.find_project_invite_candidate(
  uuid,
  text
)
from public;

revoke all on function public.add_project_member(
  uuid,
  uuid,
  public.project_role
)
from public;

revoke all on function public.remove_project_member(
  uuid,
  uuid
)
from public;

revoke all on function public.transfer_project_ownership(
  uuid,
  uuid
)
from public;


-- Security helper permissions

grant execute
on function public.is_project_member(uuid)
to anon, authenticated;

grant execute
on function public.has_project_role(
  uuid,
  public.project_role[]
)
to anon, authenticated;

grant execute
on function public.can_access_project(uuid)
to anon, authenticated;

grant execute
on function public.can_view_profile(uuid)
to anon, authenticated;

grant execute
on function public.get_my_profile_email()
to authenticated;


-- RPC permissions

grant execute
on function public.create_project(
  text,
  text,
  public.project_visibility
)
to authenticated;

grant execute
on function public.find_project_invite_candidate(
  uuid,
  text
)
to authenticated;

grant execute
on function public.add_project_member(
  uuid,
  uuid,
  public.project_role
)
to authenticated;

grant execute
on function public.remove_project_member(
  uuid,
  uuid
)
to authenticated;

grant execute
on function public.transfer_project_ownership(
  uuid,
  uuid
)
to authenticated;


-- ============================================================
-- END OF INITIAL SCHEMA & SECURITY MIGRATION
-- ============================================================

commit;
