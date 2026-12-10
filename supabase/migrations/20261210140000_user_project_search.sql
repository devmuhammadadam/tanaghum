
-- =========================================================
-- User & Project Search
-- TEST database first. Do not apply to production.
-- =========================================================

-- 1. Enable trigram search
CREATE EXTENSION IF NOT EXISTS pg_trgm
WITH SCHEMA extensions;

-- 2. Trigram indexes
CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm
ON public.profiles
USING gin (username extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm
ON public.profiles
USING gin (full_name extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_projects_name_trgm
ON public.projects
USING gin (name extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_projects_description_trgm
ON public.projects
USING gin (description extensions.gin_trgm_ops);

-- 3. Search users
CREATE OR REPLACE FUNCTION public.search_users(p_query text)
RETURNS TABLE (
  username text,
  full_name text,
  avatar_url text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_query text := pg_catalog.btrim(p_query);
  v_escaped text;
  v_pattern text;
BEGIN
  IF v_query IS NULL OR pg_catalog.char_length(v_query) < 2 THEN
    RETURN;
  END IF;

  -- Escape LIKE special characters
  v_escaped := pg_catalog.replace(v_query, E'\\', E'\\\\');
  v_escaped := pg_catalog.replace(v_escaped, '%', E'\\%');
  v_escaped := pg_catalog.replace(v_escaped, '_', E'\\_');
  v_pattern := '%' || v_escaped || '%';

  RETURN QUERY
  SELECT
    p.username::text,
    p.full_name::text,
    p.avatar_url::text
  FROM public.profiles AS p
  WHERE
    p.username IS NOT NULL
    AND (
      p.username ILIKE v_pattern ESCAPE E'\\'
      OR p.full_name ILIKE v_pattern ESCAPE E'\\'
    )
  ORDER BY
    CASE
      WHEN pg_catalog.lower(p.username) = pg_catalog.lower(v_query) THEN 0
      WHEN pg_catalog.lower(p.full_name) = pg_catalog.lower(v_query) THEN 0
      WHEN p.username ILIKE v_escaped || '%' ESCAPE E'\\' THEN 1
      WHEN p.full_name ILIKE v_escaped || '%' ESCAPE E'\\' THEN 1
      ELSE 2
    END,
    p.username
  LIMIT 5;
END;
$$;

-- 4. Search projects with privacy enforcement
CREATE OR REPLACE FUNCTION public.search_projects(p_query text)
RETURNS TABLE (
  id uuid,
  name text,
  description text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_query text := pg_catalog.btrim(p_query);
  v_escaped text;
  v_pattern text;
  v_user_id uuid := auth.uid();
BEGIN
  IF v_query IS NULL OR pg_catalog.char_length(v_query) < 2 THEN
    RETURN;
  END IF;

  -- Escape LIKE special characters
  v_escaped := pg_catalog.replace(v_query, E'\\', E'\\\\');
  v_escaped := pg_catalog.replace(v_escaped, '%', E'\\%');
  v_escaped := pg_catalog.replace(v_escaped, '_', E'\\_');
  v_pattern := '%' || v_escaped || '%';

  RETURN QUERY
  SELECT
    p.id,
    p.name::text,
    p.description::text
  FROM public.projects AS p
  WHERE
    (
      p.visibility = 'public'::public.project_visibility
      OR (
        v_user_id IS NOT NULL
        AND (
          p.owner_id = v_user_id
          OR EXISTS (
            SELECT 1
            FROM public.project_members AS pm
            WHERE pm.project_id = p.id
              AND pm.user_id = v_user_id
          )
        )
      )
    )
    AND (
      p.name ILIKE v_pattern ESCAPE E'\\'
      OR COALESCE(p.description, '') ILIKE v_pattern ESCAPE E'\\'
    )
  ORDER BY
    CASE
      WHEN pg_catalog.lower(p.name) = pg_catalog.lower(v_query) THEN 0
      WHEN p.name ILIKE v_escaped || '%' ESCAPE E'\\' THEN 1
      ELSE 2
    END,
    p.name
  LIMIT 5;
END;
$$;

-- 5. Explicit RPC permissions
REVOKE ALL ON FUNCTION public.search_users(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_projects(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.search_users(text)
TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.search_projects(text)
TO anon, authenticated;
