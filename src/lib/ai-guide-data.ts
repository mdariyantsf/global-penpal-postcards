import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { guidePartsSchema, type GuideMessage } from "./ai-guide";

export const guideHistoryOptions = () => queryOptions({
  queryKey: ["ai-guide-history"],
  queryFn: async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Please sign in again.");
    const messages: GuideMessage[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("ai_guide_messages").select("client_id, role, parts")
        .eq("user_id", auth.user.id).order("created_at").order("id").range(offset, offset + 499);
      if (error) throw new Error("Your saved conversation could not be loaded. Please reload.");
      for (const row of data) {
        if (row.role !== "user" && row.role !== "assistant") throw new Error("A saved message is invalid.");
        messages.push({ id: row.client_id, role: row.role, parts: guidePartsSchema.parse(row.parts) });
      }
      if (data.length < 500) break;
    }
    return { userId: auth.user.id, messages };
  },
  staleTime: Infinity,
});

export async function saveGuideMessage(userId: string, message: GuideMessage) {
  const { error } = await supabase.from("ai_guide_messages").insert({
    user_id: userId, client_id: message.id, role: message.role, parts: guidePartsSchema.parse(message.parts),
  });
  if (error && error.code !== "23505") throw new Error("This message could not be saved to your account.");
}

export async function uploadGuideFile(userId: string, file: File) {
  const path = `${userId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage.from("ai-guide").upload(path, file, { contentType: file.type });
  if (error) throw new Error("The attachment could not be saved. Your input is preserved.");
  return path;
}