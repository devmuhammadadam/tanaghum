-- ============================================================
-- TANAGHUM | Project Join Requests
-- Target: tanaghum-test ONLY
-- Pending requests, rejection markers, RPCs and access policies.
-- This migration is prepared locally; do not apply to production.
-- ============================================================

begin;

-- ============================================================
-- 1. TABLES
-- ============================================================

create table public.project_join_requests (
  id uuid primary key default gen_random_uuid(),

  project_id uuid not null
    references public.projects(id) on delete cascade,

  user_id uuid not null
    references public.profiles(id) on delete cascade,

  requested_at timestamptz not null default now(),

  constraint project_join_requests_project_user_unique
    unique (project_id, user_id)
);

create index project_join_requests_project_requested_idx
  on public.project_join_requests(project_id, requested_at);


create table public.project_join_request_rejections (
  project_id uuid not null
    references public.projects(id) on delete cascade,

  user_id uuid not null
    references public.profiles(id) on delete cascade,

  rejected_at timestamptz not null default now(),

  primary key (project_id, user_id)
);

alter table public.project_join_requests enable row level security;
alter table public.project_join_request_rejections enable row level security;

-- All access goes through the RPC functions below.
revoke all on public.project_join_requests
  from public, anon, authenticated;

revoke all on public.project_join_request_rejections
  from public, anon, authenticated;


-- ============================================================
-- 2. SUBMIT REQUEST
-- ============================================================

create or replace function public.submit_project_join_request(
  p_project_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_owner_id uuid;
  v_visibility public.project_visibility;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select p.owner_id, p.visibility
    into v_owner_id, v_visibility
  from public.projects p
  where p.id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  if v_visibility <> 'public' then
    raise exception 'Join requests are only available for public projects';
  end if;

  if v_owner_id = v_user_id
     or exists (
       select 1
       from public.project_members pm
       where pm.project_id = p_project_id
         and pm.user_id = v_user_id
     ) then
    raise exception 'You are already a project member';
  end if;

  if exists (
    select 1
    from public.project_join_request_rejections r
    where r.project_id = p_project_id
      and r.user_id = v_user_id
  ) then
    raise exception 'You cannot submit another request for this project';
  end if;

  insert into public.project_join_requests (project_id, user_id)
  values (p_project_id, v_user_id);

  -- Notify the owner and all admins, without duplicate recipients.
  insert into public.notifications (
    recipient_id, type, payload, project_id
  )
  select recipients.user_id,
         'project_join_request_received',
         jsonb_build_object('actor_id', v_user_id),
         p_project_id
  from (
    select v_owner_id as user_id
    union
    select pm.user_id
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.role = 'admin'
  ) recipients;
end;
$$;


-- ============================================================
-- 3. CANCEL REQUEST
-- ============================================================

create or replace function public.cancel_project_join_request(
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

  -- Serialize cancellation against project-level decisions.
  perform 1
  from public.projects p
  where p.id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  delete from public.project_join_requests r
  where r.project_id = p_project_id
    and r.user_id = v_user_id;

  if not found then
    raise exception 'Pending request not found';
  end if;
end;
$$;


-- ============================================================
-- 4. ACCEPT REQUEST
-- ============================================================

create or replace function public.accept_project_join_request(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_project_id uuid;
  v_applicant_id uuid;
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select r.project_id
    into v_project_id
  from public.project_join_requests r
  where r.id = p_request_id;

  if v_project_id is null then
    raise exception 'Pending request not found';
  end if;

  perform 1
  from public.projects p
  where p.id = v_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  select r.user_id
    into v_applicant_id
  from public.project_join_requests r
  where r.id = p_request_id
    and r.project_id = v_project_id
  for update;

  if not found then
    raise exception 'Pending request not found';
  end if;

  select p.owner_id
    into v_owner_id
  from public.projects p
  where p.id = v_project_id;

  if v_user_id <> v_owner_id
     and not exists (
       select 1
       from public.project_members pm
       where pm.project_id = v_project_id
         and pm.user_id = v_user_id
         and pm.role = 'admin'
     ) then
    raise exception 'Not authorized to manage join requests';
  end if;

  if exists (
    select 1
    from public.project_members pm
    where pm.project_id = v_project_id
      and pm.user_id = v_applicant_id
  ) then
    raise exception 'Applicant is already a project member';
  end if;

  insert into public.project_members (
    project_id, user_id, role
  )
  values (
    v_project_id, v_applicant_id, 'member'
  );

  -- The existing project_member_added trigger sends the
  -- membership notification. Do not send another one here.
  delete from public.project_join_requests
  where id = p_request_id;
end;
$$;


-- ============================================================
-- 5. REJECT REQUEST
-- ============================================================

create or replace function public.reject_project_join_request(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_project_id uuid;
  v_applicant_id uuid;
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select r.project_id
    into v_project_id
  from public.project_join_requests r
  where r.id = p_request_id;

  if v_project_id is null then
    raise exception 'Pending request not found';
  end if;

  perform 1
  from public.projects p
  where p.id = v_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  select r.user_id
    into v_applicant_id
  from public.project_join_requests r
  where r.id = p_request_id
    and r.project_id = v_project_id
  for update;

  if not found then
    raise exception 'Pending request not found';
  end if;

  select p.owner_id
    into v_owner_id
  from public.projects p
  where p.id = v_project_id;

  if v_user_id <> v_owner_id
     and not exists (
       select 1
       from public.project_members pm
       where pm.project_id = v_project_id
         and pm.user_id = v_user_id
         and pm.role = 'admin'
     ) then
    raise exception 'Not authorized to manage join requests';
  end if;

  delete from public.project_join_requests
  where id = p_request_id;

  insert into public.project_join_request_rejections (
    project_id, user_id
  )
  values (
    v_project_id, v_applicant_id
  )
  on conflict (project_id, user_id) do nothing;

  insert into public.notifications (
    recipient_id, type, payload, project_id
  )
  values (
    v_applicant_id,
    'project_join_request_rejected',
    jsonb_build_object('actor_id', v_user_id),
    v_project_id
  );
end;
$$;


-- ============================================================
-- 6. LIST PENDING REQUESTS
-- ============================================================

create or replace function public.list_project_join_requests(
  p_project_id uuid
)
returns table (
  id uuid,
  user_id uuid,
  full_name text,
  avatar_url text,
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
  select r.id,
         r.user_id,
         pr.full_name,
         pr.avatar_url,
         r.requested_at
  from public.project_join_requests r
  join public.profiles pr on pr.id = r.user_id
  where r.project_id = p_project_id
  order by r.requested_at asc;
end;
$$;


-- ============================================================
-- 7. COUNT PENDING REQUESTS
-- ============================================================

create or replace function public.count_project_join_requests(
  p_project_id uuid
)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_owner_id uuid;
  v_count bigint;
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
    raise exception 'Not authorized to view join request count';
  end if;

  select count(*)
    into v_count
  from public.project_join_requests r
  where r.project_id = p_project_id;

  return v_count;
end;
$$;


-- ============================================================
-- 8. FUNCTION PRIVILEGES
-- ============================================================

revoke all on function public.submit_project_join_request(uuid)
  from public, anon, authenticated;
revoke all on function public.cancel_project_join_request(uuid)
  from public, anon, authenticated;
revoke all on function public.accept_project_join_request(uuid)
  from public, anon, authenticated;
revoke all on function public.reject_project_join_request(uuid)
  from public, anon, authenticated;
revoke all on function public.list_project_join_requests(uuid)
  from public, anon, authenticated;
revoke all on function public.count_project_join_requests(uuid)
  from public, anon, authenticated;

grant execute on function public.submit_project_join_request(uuid)
  to authenticated;
grant execute on function public.cancel_project_join_request(uuid)
  to authenticated;
grant execute on function public.accept_project_join_request(uuid)
  to authenticated;
grant execute on function public.reject_project_join_request(uuid)
  to authenticated;
grant execute on function public.list_project_join_requests(uuid)
  to authenticated;
grant execute on function public.count_project_join_requests(uuid)
  to authenticated;


-- ============================================================
-- 9. RESTRICT INTERNAL READ POLICIES TO PROJECT MEMBERS
-- ============================================================

drop policy if exists project_members_select_visible
  on public.project_members;

create policy project_members_select_visible
on public.project_members
for select
to anon, authenticated
using (public.is_project_member(project_id));


drop policy if exists tasks_select_accessible
  on public.tasks;

create policy tasks_select_accessible
on public.tasks
for select
to anon, authenticated
using (public.is_project_member(project_id));


drop policy if exists comments_select_accessible
  on public.task_comments;

create policy comments_select_accessible
on public.task_comments
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
);


drop policy if exists "Users can view contributor history in accessible projects"
  on public.project_member_history;

create policy "Users can view contributor history in accessible projects"
on public.project_member_history
for select
to anon, authenticated
using (public.is_project_member(project_id));


commit;
