begin;

-- ============================================================
-- 1. AUTHORIZE PROJECT OWNERS AND ADMINS TO RECEIVE THE CHANNEL
-- ============================================================

create or replace function public.can_manage_project_join_requests(
  p_project_id text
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
    where p.id::text = p_project_id
      and (
        p.owner_id = (select auth.uid())
        or exists (
          select 1
          from public.project_members pm
          where pm.project_id = p.id
            and pm.user_id = (select auth.uid())
            and pm.role = 'admin'
        )
      )
  );
$$;

revoke all on function public.can_manage_project_join_requests(text)
  from public, anon, authenticated;

grant execute on function public.can_manage_project_join_requests(text)
  to authenticated;


-- ============================================================
-- 2. PRIVATE REALTIME CHANNEL AUTHORIZATION
-- ============================================================

drop policy if exists project_join_requests_realtime_select
  on realtime.messages;

create policy project_join_requests_realtime_select
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and (select realtime.topic()) like 'project-join-requests:%'
  and public.can_manage_project_join_requests(
    split_part((select realtime.topic()), ':', 2)
  )
);


-- ============================================================
-- 3. BROADCAST A GENERIC REFRESH SIGNAL
-- ============================================================

create or replace function public.broadcast_project_join_request_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
begin
  if tg_op = 'DELETE' then
    v_project_id := old.project_id;
  else
    v_project_id := new.project_id;
  end if;

  perform realtime.send(
    jsonb_build_object('refresh', true),
    'join_requests_changed',
    'project-join-requests:' || v_project_id::text,
    true
  );

  return null;
end;
$$;

revoke all on function public.broadcast_project_join_request_change()
  from public, anon, authenticated;


-- ============================================================
-- 4. TRIGGER
-- ============================================================

drop trigger if exists project_join_requests_broadcast
  on public.project_join_requests;

create trigger project_join_requests_broadcast
after insert or delete
on public.project_join_requests
for each row
execute function public.broadcast_project_join_request_change();

commit;
