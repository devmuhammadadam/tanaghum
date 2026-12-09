create or replace function public.get_my_project_join_request_status(
  p_project_id uuid
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1
    from public.project_join_requests r
    where r.project_id = p_project_id
      and r.user_id = v_user_id
  ) then
    return 'pending';
  end if;

  if exists (
    select 1
    from public.project_join_request_rejections r
    where r.project_id = p_project_id
      and r.user_id = v_user_id
  ) then
    return 'rejected';
  end if;

  return 'none';
end;
$$;

revoke all on function public.get_my_project_join_request_status(uuid)
  from public, anon, authenticated;

grant execute on function public.get_my_project_join_request_status(uuid)
  to authenticated;
