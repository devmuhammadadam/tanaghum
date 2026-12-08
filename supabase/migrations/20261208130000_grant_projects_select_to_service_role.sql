-- Allow the server-side admin client to check project ownership
-- before deleting a user's account.
GRANT SELECT ON TABLE public.projects TO service_role;
