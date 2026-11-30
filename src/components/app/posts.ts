import { supabase } from "@/integrations/supabase/client";

export const POST_SELECT =
  "id, content, media_path, media_type, created_at, user_id, profiles:profiles!posts_user_id_fkey(id, name, country, avatar_path), likes(user_id), comments(count)";

export async function fetchPosts(userId?: string) {
  let q = supabase.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(100);
  if (userId) q = q.eq("user_id", userId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export type FeedPost = Awaited<ReturnType<typeof fetchPosts>>[number];
