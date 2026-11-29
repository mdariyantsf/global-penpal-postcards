import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/lib/app-data";
import { adminRemoveProfile } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — GlobalMeet" }, { name: "description", content: "GlobalMeet reports." }, { property: "og:title", content: "Admin — GlobalMeet" }, { property: "og:description", content: "GlobalMeet reports." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminPage,
});

function AdminPage() {
  const isAdmin = useIsAdmin();
  const qc = useQueryClient();
  const remove = useServerFn(adminRemoveProfile);
  const reports = useQuery({
    queryKey: ["reports"], enabled: isAdmin.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.from("reports").select("id, reason, created_at, post_id, profile_id, posts(id, content, media_path, user_id), target:profiles!reports_profile_id_fkey(id, name), reporter:profiles!reports_reporter_id_fkey(name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  if (isAdmin.isLoading) return null;
  if (!isAdmin.data) return <p className="text-center text-muted-foreground">You do not have access to this page.</p>;

  async function deletePost(id: string, path: string | null) {
    if (!window.confirm("Delete this post?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) return void toast.error("Could not delete the post");
    if (path) await supabase.storage.from("media").remove([path]);
    toast.success("Post deleted"); qc.invalidateQueries();
  }
  async function removeProfile(userId: string) {
    if (!window.confirm("Remove this profile and all its content?")) return;
    try { await remove({ data: { userId } }); toast.success("Profile removed"); qc.invalidateQueries(); } catch { toast.error("Could not remove the profile"); }
  }
  return (
    <div className="space-y-3">
      <h1 className="font-display text-2xl text-primary">Reports</h1>
      {reports.data?.length === 0 && <p className="text-sm text-muted-foreground">No reports.</p>}
      {reports.data?.map((r) => {
        const ownerId = r.posts?.user_id ?? r.target?.id;
        return (
          <div key={r.id} className="space-y-2 rounded-xl border bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">{r.post_id ? "Post" : "Profile"} · by {r.reporter?.name || "Member"} · {new Date(r.created_at).toLocaleString()}</p>
            <p className="font-medium">{r.reason}</p>
            {r.posts && <p className="rounded-md bg-muted p-2 text-sm">{r.posts.content || "(media post)"}</p>}
            {r.target && <Link to="/members/$id" params={{ id: r.target.id }} className="text-sm text-primary underline">{r.target.name || "Member"}</Link>}
            <div className="flex flex-wrap gap-2">
              {r.posts && <Button size="sm" variant="destructive" onClick={() => deletePost(r.posts!.id, r.posts!.media_path)}>Delete post</Button>}
              {ownerId && <Button size="sm" variant="outline" onClick={() => removeProfile(ownerId)}>Remove profile</Button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
