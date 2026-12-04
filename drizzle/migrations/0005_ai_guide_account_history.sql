CREATE TABLE public.ai_guide_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  parts jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(parts) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);
GRANT SELECT, INSERT ON public.ai_guide_messages TO authenticated;
GRANT ALL ON public.ai_guide_messages TO service_role;
ALTER TABLE public.ai_guide_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read active AI history" ON public.ai_guide_messages FOR SELECT TO authenticated USING (user_id = auth.uid() AND public.is_active_member());
CREATE POLICY "Owners save active AI history" ON public.ai_guide_messages FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_active_member());
CREATE INDEX ai_guide_history_owner_created ON public.ai_guide_messages(user_id, created_at, id);