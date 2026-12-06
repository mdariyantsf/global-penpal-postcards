import { supabase } from "@/integrations/supabase/client";
import { emailSchema, otpSchema } from "@/lib/auth-schemas";

/** Only hosted Auth can issue, expire and consume password-recovery codes. */
export async function verifyEmailCode(email: string, code: string) {
  const address = emailSchema.parse(email);
  const token = otpSchema.parse(code);
  const { error } = await supabase.auth.verifyOtp({ email: address, token, type: "recovery" });
  if (error) throw new Error("The code is invalid or expired. Request a new code.");
  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user || !data.user.email_confirmed_at) {
    throw new Error("Verification could not be completed. Request a new code.");
  }
  return data.user;
}

export async function requestEmailCode(email: string) {
  const address = emailSchema.parse(email);
  const { error } = await supabase.auth.resetPasswordForEmail(address, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}
