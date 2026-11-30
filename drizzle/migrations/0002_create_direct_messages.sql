CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (sender_id <> receiver_id)
);
CREATE INDEX IF NOT EXISTS dm_pair_idx ON public.direct_messages (sender_id, receiver_id, created_at);
CREATE INDEX IF NOT EXISTS dm_receiver_idx ON public.direct_messages (receiver_id, created_at);
GRANT SELECT, INSERT ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read conversation" ON public.direct_messages FOR SELECT TO authenticated
USING ((sender_id = auth.uid() OR receiver_id = auth.uid()) AND NOT public.is_blocked_between(sender_id, receiver_id));
CREATE POLICY "Send message to accepted pen pal" ON public.direct_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND NOT public.is_blocked_between(sender_id, receiver_id)
  AND EXISTS (
    SELECT 1 FROM public.pen_pals p
    WHERE p.status = 'accepted'
      AND ((p.requester_id = sender_id AND p.addressee_id = receiver_id)
        OR (p.requester_id = receiver_id AND p.addressee_id = sender_id))
  )
);
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;