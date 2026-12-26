DROP POLICY "Anyone can view posts" ON public.posts;
CREATE POLICY "Signed-in accounts read posts" ON public.posts FOR SELECT TO anon, authenticated
  USING ((SELECT public.app_user_id()) IS NOT NULL);