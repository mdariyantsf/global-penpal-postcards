import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Removes every uploaded file of a user, then the auth account (profile and content cascade). */
export async function purgeUser(userId: string) {
  const { data: files } = await supabaseAdmin.storage.from("media").list(userId, { limit: 1000 });
  if (files && files.length > 0) {
    await supabaseAdmin.storage.from("media").remove(files.map((f) => `${userId}/${f.name}`));
  }
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("deleteUser failed", error);
    throw new Error("Could not delete the account");
  }
}
