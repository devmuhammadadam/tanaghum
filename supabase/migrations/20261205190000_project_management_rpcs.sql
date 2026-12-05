
begin;

-- ============================================================
-- TANAGHUM | Project Management RPCs
-- Update and permanently delete projects.
-- ============================================================


-- ============================================================
-- 1. UPDATE PROJECT
-- ============================================================

create or replace function public.update_project(
  p_project_id uuid,
  p_name text,
  p_description text default null,
  p_visibility public.project_visibility default 'public'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_name text;
  v_description text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_name := nullif(trim(coalesce(p_name, '')), '');
  v_description := nullif(trim(coalesce(p_description, '')), '');

  if v_name is null then
    raise exception 'Project name is required';
  end if;

  if length(v_name) > 100 then
    raise exception 'Project name is too long';
  end if;

  if v_description is not null
     and length(v_description) > 1000 then
    raise exception 'Project description is too long';
  end if;

  if p_visibility is null then
    raise exception 'Project visibility is required';
  end if;

  update public.projects
  set
    name = v_name,
    description = v_description,
    visibility = p_visibility
  where id = p_project_id
    and public.has_project_role(
      id,
      array['owner', 'admin']::public.project_role[]
    );

  if not found then
    raise exception 'Project not found or insufficient permissions';
  end if;
end;
$$;


-- ============================================================
-- 2. PERMANENTLY DELETE PROJECT
-- ============================================================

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
      array['owner', 'admin']::public.project_role[]
    );

  if not found then
    raise exception 'Project not found or insufficient permissions';
  end if;
end;
$$;


-- ============================================================
-- 3. FUNCTION PRIVILEGES
-- ============================================================

revoke all on function public.update_project(
  uuid,
  text,
  text,
  public.project_visibility
)
from public, anon, authenticated;

revoke all on function public.delete_project(uuid)
from public, anon, authenticated;


grant execute on function public.update_project(
  uuid,
  text,
  text,
  public.project_visibility
)
to authenticated;

grant execute on function public.delete_project(uuid)
to authenticated;


commit;
