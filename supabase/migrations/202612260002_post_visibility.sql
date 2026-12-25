-- Keep existing grants and permissive policies. Restrict reads even when
-- an existing public SELECT policy is broader. Roles must be admin-managed.
BEGIN;
-- The dashboard/service role manages roles. A browser may edit only ordinary
-- profile fields. Also block changing the identity of an existing admin row.
CREATE OR REPLACE FUNCTION public.guard_profile_role() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role IS DISTINCT FROM 'user' THEN
        RAISE EXCEPTION 'Role assignment requires a trusted administrator';
      END IF;
    ELSIF NEW.role IS DISTINCT FROM OLD.role OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Identity and role are managed by the administrator';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_profile_identity BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

-- Restrict existing policies without granting any additional access.
CREATE OR REPLACE FUNCTION public.portal_session_verified() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(auth.jwt()->>'aal', '') = 'aal2' OR NOT EXISTS (
    SELECT 1 FROM auth.mfa_factors WHERE user_id = auth.uid() AND status = 'verified'
  );
$$;
REVOKE ALL ON FUNCTION public.portal_session_verified() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_session_verified() TO authenticated;

DO $$
DECLARE rel text;
BEGIN
  FOREACH rel IN ARRAY ARRAY['profiles', 'posts', 'comments', 'likes'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rel);
    EXECUTE format('CREATE POLICY enrolled_session ON public.%I AS RESTRICTIVE
      FOR ALL TO authenticated USING ((SELECT public.portal_session_verified()))
      WITH CHECK ((SELECT public.portal_session_verified()))', rel);
  END LOOP;
END;
$$;

CREATE POLICY published_or_admin ON public.posts AS RESTRICTIVE
FOR SELECT TO anon, authenticated USING (
  status IS NULL OR status = 'published' OR
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);
CREATE POLICY admin_post_create ON public.posts AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
CREATE POLICY admin_post_edit ON public.posts AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
CREATE POLICY admin_post_delete ON public.posts AS RESTRICTIVE FOR DELETE TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
COMMIT;
