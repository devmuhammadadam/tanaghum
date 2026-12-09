begin;

create or replace function public.get_my_profile_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'bio', p.bio,
    'contact_email', p.contact_email,
    'phone', p.phone,
    'external_links', coalesce(p.external_links, '[]'::jsonb)
  )
  from public.profiles as p
  where p.id = (select auth.uid());
$$;

revoke all on function public.get_my_profile_settings()
from public, anon, authenticated;

grant execute on function public.get_my_profile_settings()
to authenticated;

commit;
