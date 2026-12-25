-- Keep existing grants and permissive policies. Restrict reads even when
-- an existing public SELECT policy is broader. Roles must be admin-managed.
BEGIN;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY published_or_admin ON public.posts AS RESTRICTIVE
FOR SELECT TO anon, authenticated USING (
  status IS NULL OR status = 'published' OR
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);
COMMIT;
