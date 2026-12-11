-- Allow the server-only service_role client to look up
-- existing users and project memberships.
-- Do not grant these permissions to anon or authenticated.

grant select (id, email)
on table public.profiles
to service_role;

grant select (project_id, user_id)
on table public.project_members
to service_role;
