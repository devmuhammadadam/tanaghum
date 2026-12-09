begin;

-- Restrict project member history table privileges.
revoke all privileges
on table public.project_member_history
from anon, authenticated, service_role;

grant select
on table public.project_member_history
to anon, authenticated;

-- Restrict service_role privileges on projects.
revoke all privileges
on table public.projects
from service_role;

grant select
on table public.projects
to service_role;

commit;