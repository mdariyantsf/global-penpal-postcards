import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Removes every uploaded file of a user, then the auth account (profile and content cascade). */
export async function purgeUser(userId: string) {
  while (true) {
    const { data: files, error: listError } = await supabaseAdmin.storage.from("media").list(userId, { limit: 100 });
    if (listError) throw new Error("Could not list the account's uploads");
    if (!files?.length) break;
    const { error: removeError } = await supabaseAdmin.storage.from("media").remove(files.map((f) => `${userId}/${f.name}`));
    if (removeError) throw new Error("Could not remove the account's uploads");
  }
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("deleteUser failed", error);
    throw new Error("Could not delete the account");
  }
}
