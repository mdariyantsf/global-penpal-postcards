CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL AND (banned_until IS NULL OR banned_until <= now())); $$;
REVOKE ALL ON FUNCTION public.is_active_member() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_member() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id WHERE r.user_id = _user_id AND r.role = _role AND lower(u.email) = 'ariyantsf@gmail.com' AND u.email_confirmed_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until <= now())); $$;

DO $$ DECLARE t text; BEGIN
FOREACH t IN ARRAY ARRAY['profiles','posts','comments','likes','pen_pals','direct_messages','blocks','reports','user_roles'] LOOP
EXECUTE format('CREATE POLICY "Active members only" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_active_member()) WITH CHECK (public.is_active_member())', t);
END LOOP;
END $$;
CREATE POLICY "Active members media only" ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_active_member()) WITH CHECK (public.is_active_member());