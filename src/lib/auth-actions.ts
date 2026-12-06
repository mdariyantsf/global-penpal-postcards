import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export async function signUpWithEmail({
  name,
  email,
  password,
}: {
  name: string;
  email: string;
  password: string;
}) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, accepted_rules: "true" } },
  });
  if (error) throw error;
  return data.session;
}

export async function continueWithGoogle() {
  const result = await lovable.auth.signInWithOAuth("google", {
    redirect_uri: window.location.origin,
  });
  if (result.error) throw result.error;
  return result;
}
