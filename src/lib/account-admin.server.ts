import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function listMembers(page: number) {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 20 });
  if (error) throw new Error("Could not load members");
  const ids = data.users.map((user) => user.id);
  const profiles = ids.length ? await supabaseAdmin.from("profiles").select("id, name, country").in("id", ids) : { data: [], error: null };
  if (profiles.error) throw new Error("Could not load member profiles");
  return {
    members: data.users.map((user) => {
      const profile = profiles.data?.find((p) => p.id === user.id);
      return { id: user.id, email: user.email ?? "", name: profile?.name ?? "", country: profile?.country ?? "", createdAt: user.created_at, confirmed: Boolean(user.email_confirmed_at), banned: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now()) };
    }),
    hasNext: data.users.length === 20,
  };
}

export async function banMember(userId: string) {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  if (error) throw new Error("Could not ban the member");
}