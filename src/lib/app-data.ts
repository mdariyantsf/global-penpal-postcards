import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user ? { id: data.user.id, email: data.user.email ?? "" } : null;
    },
    staleTime: Infinity,
  });
}

export function useIsAdmin() {
  const me = useMe();
  return useQuery({
    queryKey: ["is-admin", me.data?.id],
    enabled: !!me.data,
    queryFn: async () => {
      if (!me.data) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: me.data.id, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });
}

export function useSignedUrl(path: string | null) {
  return useQuery({
    queryKey: ["media-url", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("media").createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export async function signOutEverywhere(queryClient: QueryClient) {
  await queryClient.cancelQueries();
  queryClient.clear();
  await supabase.auth.signOut();
}

/** Blocks a member and ends any pen-pal link with them. */
export async function blockMember(myId: string, otherId: string) {
  const { error } = await supabase.from("blocks").insert({ blocker_id: myId, blocked_id: otherId });
  if (error && error.code !== "23505") throw error;
  await supabase
    .from("pen_pals")
    .delete()
    .or(`and(requester_id.eq.${myId},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${myId})`);
}
