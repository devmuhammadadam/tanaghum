begin;

create or replace function public.is_valid_external_links(p_links jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_link jsonb;
  v_url text;
begin
  if p_links is null then
    return true;
  end if;

  if jsonb_typeof(p_links) <> 'array'
     or jsonb_array_length(p_links) > 10 then
    return false;
  end if;

  for v_link in
    select value
    from jsonb_array_elements(p_links)
  loop
    if jsonb_typeof(v_link) <> 'object'
       or jsonb_typeof(v_link -> 'url') <> 'string' then
      return false;
    end if;

    v_url := v_link ->> 'url';

    if v_url !~ '^https?://[^[:space:]]+$' then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

alter table public.profiles
add constraint profiles_external_links_valid
check (public.is_valid_external_links(external_links));

commit;