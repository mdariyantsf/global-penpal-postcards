CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  caller_id uuid := auth.uid();
BEGIN
  IF caller_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = caller_id) THEN
    RAISE EXCEPTION 'Please sign in again' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id IN ('media', 'ai-guide')
      AND split_part(name, '/', 1) = caller_id::text
  ) THEN
    RAISE EXCEPTION 'Remove your uploaded files before deleting your account';
  END IF;
  DELETE FROM public.ai_guide_messages WHERE user_id = caller_id;
  DELETE FROM auth.users WHERE id = caller_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
COMMENT ON FUNCTION public.delete_own_account() IS 'Self-service deletion only: caller identity comes from auth.uid(), never a supplied user ID. Storage API cleanup must finish first.';
CREATE POLICY "Owners delete AI attachments"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'ai-guide' AND (storage.foldername(name))[1] = auth.uid()::text AND public.is_active_member());