
-- ============================================================
-- Tanaghum: Usernames
-- Migration: 20261210120000_usernames.sql
--
-- Username rules:
-- - 3 to 20 characters.
-- - Lowercase English letters, digits, and underscores.
-- - Cannot start or end with an underscore.
-- - Globally unique.
-- - Automatically generated from email on account creation.
-- - Changeable once every 7 days.
-- - Previous username reserved for 30 days.
--
-- Security:
-- - No direct API access to username_reservations.
-- - No direct API access to profiles.username is granted here.
-- - Public profile visibility is delegated to the existing
--   get_public_member_profile(uuid) function.
-- - Email remains protected.
-- ============================================================


-- ============================================================
-- 1. Add username columns
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN username text,
  ADD COLUMN username_changed_at timestamptz;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_format
  CHECK (
    username IS NULL
    OR username ~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
  );

CREATE UNIQUE INDEX profiles_username_unique
  ON public.profiles (username);


-- ============================================================
-- 2. Username reservation history
-- ============================================================

CREATE TABLE public.username_reservations (
  username text PRIMARY KEY,

  user_id uuid NOT NULL
    REFERENCES auth.users(id)
    ON DELETE CASCADE,

  reserved_until timestamptz NOT NULL,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT username_reservations_format
  CHECK (
    username ~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
  )
);

ALTER TABLE public.username_reservations
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.username_reservations
  FROM PUBLIC, anon, authenticated, service_role;


-- ============================================================
-- 3. Username candidate generator
-- ============================================================

CREATE OR REPLACE FUNCTION public.generate_username_candidate(
  p_email text,
  p_attempt integer DEFAULT 0
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = ''
AS $$
DECLARE
  v_base text;
  v_suffix text;
BEGIN
  v_base := lower(
    split_part(coalesce(p_email, ''), '@', 1)
  );

  v_base := regexp_replace(
    v_base,
    '[^a-z0-9]+',
    '_',
    'g'
  );

  v_base := trim(both '_' FROM v_base);

  IF length(v_base) < 3 THEN
    v_base := 'user';
  END IF;

  -- First attempt: use the sanitized email prefix.
  IF p_attempt <= 0 THEN
    v_base := trim(
      both '_' FROM left(v_base, 20)
    );

    IF length(v_base) < 3 THEN
      v_base := 'user';
    END IF;

    RETURN v_base;
  END IF;

  -- Retry attempts: append a five-digit suffix.
  v_base := trim(
    both '_' FROM left(v_base, 14)
  );

  IF length(v_base) < 3 THEN
    v_base := 'user';
  END IF;

  v_suffix := lpad(
    floor(random() * 100000)::integer::text,
    5,
    '0'
  );

  RETURN v_base || '_' || v_suffix;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_username_candidate(
  text,
  integer
)
FROM PUBLIC, anon, authenticated;


-- ============================================================
-- 4. Backfill existing profiles
-- ============================================================

DO $$
DECLARE
  v_profile record;
  v_candidate text;
  v_attempt integer;
  v_done boolean;
  v_constraint_name text;
BEGIN
  FOR v_profile IN
    SELECT id, email
    FROM public.profiles
    WHERE username IS NULL
    ORDER BY created_at, id
  LOOP
    v_attempt := 0;
    v_done := false;

    WHILE NOT v_done LOOP
      v_candidate :=
        public.generate_username_candidate(
          v_profile.email,
          v_attempt
        );

      BEGIN
        UPDATE public.profiles
        SET username = v_candidate
        WHERE id = v_profile.id
          AND username IS NULL;

        v_done := true;

      EXCEPTION
        WHEN unique_violation THEN
          GET STACKED DIAGNOSTICS
            v_constraint_name = CONSTRAINT_NAME;

          IF v_constraint_name <> 'profiles_username_unique' THEN
            RAISE;
          END IF;

          v_attempt := v_attempt + 1;

          IF v_attempt > 1000 THEN
            RAISE EXCEPTION
              'Could not generate a unique username for user %',
              v_profile.id;
          END IF;
      END;
    END LOOP;
  END LOOP;
END;
$$;

ALTER TABLE public.profiles
  ALTER COLUMN username SET NOT NULL;


-- ============================================================
-- 5. Update new-user profile creation trigger
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_candidate text;
  v_attempt integer := 0;
  v_constraint_name text;
  v_is_reserved boolean;
BEGIN
  IF NEW.email IS NULL THEN
    RAISE EXCEPTION 'Tanaghum requires an email address';
  END IF;

  -- Preserve existing profile behavior:
  -- update email only when the profile already exists.

  UPDATE public.profiles
  SET email = NEW.email
  WHERE id = NEW.id;

  IF FOUND THEN
    RETURN NEW;
  END IF;

  LOOP
    v_candidate :=
      public.generate_username_candidate(
        NEW.email,
        v_attempt
      );

    -- Serialize attempts to claim the same username.
    PERFORM pg_advisory_xact_lock(
      hashtextextended(v_candidate, 0)
    );

    -- A username with an active reservation cannot be
    -- assigned to a newly created account.

    SELECT EXISTS (
      SELECT 1
      FROM public.username_reservations r
      WHERE r.username = v_candidate
        AND r.reserved_until > now()
    )
    INTO v_is_reserved;

    IF v_is_reserved THEN
      v_attempt := v_attempt + 1;

      IF v_attempt > 1000 THEN
        RAISE EXCEPTION
          'Could not generate an available username for user %',
          NEW.id;
      END IF;

      CONTINUE;
    END IF;

    BEGIN
      INSERT INTO public.profiles (
        id,
        email,
        full_name,
        avatar_url,
        username
      )
      VALUES (
        NEW.id,
        NEW.email,
        coalesce(
          NEW.raw_user_meta_data ->> 'full_name',
          NEW.raw_user_meta_data ->> 'name'
        ),
        NEW.raw_user_meta_data ->> 'avatar_url',
        v_candidate
      )
      ON CONFLICT (id)
      DO UPDATE SET
        email = EXCLUDED.email;

      RETURN NEW;

    EXCEPTION
      WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
          v_constraint_name = CONSTRAINT_NAME;

        IF v_constraint_name <> 'profiles_username_unique' THEN
          RAISE;
        END IF;

        v_attempt := v_attempt + 1;

        IF v_attempt > 1000 THEN
          RAISE EXCEPTION
            'Could not generate a unique username for new user %',
            NEW.id;
        END IF;
    END;
  END LOOP;
END;
$$;


-- ============================================================
-- 6. Check username availability
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_username_availability(
  p_username text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_username text :=
    lower(trim(coalesce(p_username, '')));
BEGIN
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_username !~
    '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
  THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.username = v_username
      AND p.id <> v_user_id
  ) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.username_reservations r
    WHERE r.username = v_username
      AND r.user_id <> v_user_id
      AND r.reserved_until > now()
  ) THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;


-- ============================================================
-- 7. Update current user's username
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_my_username(
  p_username text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_new_username text :=
    lower(trim(coalesce(p_username, '')));

  v_old_username text;
  v_first_lock text;
  v_second_lock text;
  v_rows integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_new_username !~
    '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
  THEN
    RAISE EXCEPTION 'Invalid username format';
  END IF;

  -- Lock this user's profile.
  SELECT p.username
  INTO v_old_username
  FROM public.profiles p
  WHERE p.id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_old_username = v_new_username THEN
    RETURN true;
  END IF;

  -- Lock both names in deterministic order.
  IF v_old_username < v_new_username THEN
    v_first_lock := v_old_username;
    v_second_lock := v_new_username;
  ELSE
    v_first_lock := v_new_username;
    v_second_lock := v_old_username;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_first_lock, 0)
  );

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_second_lock, 0)
  );

  -- Seven-day cooldown.
  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.username_changed_at IS NOT NULL
      AND p.username_changed_at > now() - interval '7 days'
  ) THEN
    RAISE EXCEPTION
      'Username can only be changed once every 7 days';
  END IF;

  -- Current username ownership check.
  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.username = v_new_username
      AND p.id <> v_user_id
  ) THEN
    RAISE EXCEPTION 'Username is already taken';
  END IF;

  -- Delete expired reservation for the requested name.
  DELETE FROM public.username_reservations
  WHERE username = v_new_username
    AND reserved_until <= now();

  -- The user may reclaim their own reserved username.
  DELETE FROM public.username_reservations
  WHERE username = v_new_username
    AND user_id = v_user_id;

  -- Active reservation by another user blocks the name.
  IF EXISTS (
    SELECT 1
    FROM public.username_reservations r
    WHERE r.username = v_new_username
      AND r.user_id <> v_user_id
      AND r.reserved_until > now()
  ) THEN
    RAISE EXCEPTION 'Username is reserved';
  END IF;

  -- Reserve the old username for 30 days.
  INSERT INTO public.username_reservations (
    username,
    user_id,
    reserved_until
  )
  VALUES (
    v_old_username,
    v_user_id,
    now() + interval '30 days'
  )
  ON CONFLICT (username)
  DO UPDATE SET
    user_id = EXCLUDED.user_id,
    reserved_until = EXCLUDED.reserved_until,
    created_at = now()
  WHERE
    public.username_reservations.user_id = EXCLUDED.user_id
    OR public.username_reservations.reserved_until <= now();

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows <> 1 THEN
    RAISE EXCEPTION
      'Could not reserve the previous username';
  END IF;

  UPDATE public.profiles
  SET
    username = v_new_username,
    username_changed_at = now(),
    updated_at = now()
  WHERE id = v_user_id;

  RETURN true;
END;
$$;


-- ============================================================
-- 8. Current user's profile settings with username
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_my_profile_settings_with_username()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    coalesce(
      public.get_my_profile_settings(),
      '{}'::jsonb
    )
    ||
    jsonb_build_object(
      'username',
      p.username,
      'username_changed_at',
      p.username_changed_at
    )
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;


-- ============================================================
-- 9. Public profile lookup by username
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_public_member_profile_by_username(
  p_username text
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    public.get_public_member_profile(p.id)
    ||
    jsonb_build_object(
      'username',
      p.username
    )
  FROM public.profiles p
  WHERE p.username =
    lower(trim(coalesce(p_username, '')))
    AND p.username ~
      '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$';
$$;


-- ============================================================
-- 10. Function permissions
-- ============================================================

REVOKE ALL ON FUNCTION public.check_username_availability(text)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.update_my_username(text)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_my_profile_settings_with_username()
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_member_profile_by_username(text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.check_username_availability(text)
  TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_my_username(text)
  TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_my_profile_settings_with_username()
  TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_public_member_profile_by_username(text)
  TO anon, authenticated;


-- No direct SELECT grant is added for profiles.username.
-- Public access to usernames is provided through the RPC above.


-- ============================================================
-- End of migration
-- ============================================================
