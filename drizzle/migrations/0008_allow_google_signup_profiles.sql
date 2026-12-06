CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(new.raw_user_meta_data->>'accepted_rules', '') <> 'true'
     AND coalesce(new.raw_app_meta_data->>'provider', '') <> 'google' THEN
    RAISE EXCEPTION 'You must be 13 or older and accept the community rules';
  END IF;

  INSERT INTO public.profiles (id, name)
  VALUES (
    new.id,
    left(
      coalesce(
        nullif(new.raw_user_meta_data->>'name', ''),
        nullif(new.raw_user_meta_data->>'full_name', ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'New member'
      ),
      80
    )
  );
  RETURN new;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;