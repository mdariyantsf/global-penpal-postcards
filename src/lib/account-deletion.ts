import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;

async function removeFolder(client: Client, bucketName: string, folder: string): Promise<void> {
  const bucket = client.storage.from(bucketName);
  let previousPage = "";
  while (true) {
    const { data: entries, error } = await bucket.list(folder, {
      limit: 100, sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error("Could not read your uploads. Your account has not been deleted.");
    if (!entries?.length) return;
    const page = JSON.stringify(entries.map((entry) => entry.name));
    if (page === previousPage) throw new Error("Some uploads could not be removed. Please try again.");
    previousPage = page;
    const files: string[] = [];
    for (const entry of entries) {
      const path = `${folder}/${entry.name}`;
      if (entry.id === null) await removeFolder(client, bucketName, path);
      else files.push(path);
    }
    if (files.length) {
      const { error: removeError } = await bucket.remove(files);
      if (removeError) throw new Error("Could not remove your uploads. Your account has not been deleted.");
    }
  }
}

/** Uses the verified caller only; the database independently derives auth.uid(). */
export async function deleteOwnAccount(client: Client): Promise<void> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("Please sign in again.");
  await removeFolder(client, "media", data.user.id);
  await removeFolder(client, "ai-guide", data.user.id);
  const { error: deleteError } = await client.rpc("delete_own_account");
  if (deleteError) throw new Error("Could not delete your account. Please try again.");
}