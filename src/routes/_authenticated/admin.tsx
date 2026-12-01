import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useIsAdmin, useMe } from "@/lib/app-data";
import { adminRemoveProfile, adminListMembers, adminBanMember } from "@/lib/account.functions";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — GlobalMeet" }, { name: "description", content: "GlobalMeet reports." }, { property: "og:title", content: "Admin — GlobalMeet" }, { property: "og:description", content: "GlobalMeet reports." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminPage,
});

function AdminPage() {
  const isAdmin = useIsAdmin();
  const qc = useQueryClient();
  const remove = useServerFn(adminRemoveProfile);
  const list = useServerFn(adminListMembers);
  const ban = useServerFn(adminBanMember);
  const me = useMe();
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const members = useQuery({
    queryKey: ["admin-members", page], enabled: isAdmin.data === true,
    queryFn: () => list({ data: { page } }),
  });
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
    if (!window.confirm("Permanently delete this account, profile, and all content? This cannot be undone. Deletion alone does not prevent a new signup.")) return;
    setBusyId(userId);
    try { await remove({ data: { userId } }); toast.success("Profile removed"); qc.invalidateQueries(); } catch { toast.error("Could not remove the profile"); }
    finally { setBusyId(null); }
  }
  async function banProfile(userId: string) {
    if (!window.confirm("Ban this account? It will lose member access and cannot sign in again. Its existing posts will remain.")) return;
    setBusyId(userId);
    try { await ban({ data: { userId } }); toast.success("Member banned"); qc.invalidateQueries({ queryKey: ["admin-members"] }); }
    catch { toast.error("Could not ban the member"); }
    finally { setBusyId(null); }
  }
  return (
    <div className="space-y-3">
      <h1 className="font-display text-2xl text-primary">Members</h1>
      {members.isPending && <p className="text-sm text-muted-foreground">Loading members…</p>}
      {members.isError && <div role="alert"><p className="text-sm text-destructive">Could not load members.</p><Button variant="outline" onClick={() => members.refetch()}>Try again</Button></div>}
      {members.data?.members.length === 0 && <p className="text-sm text-muted-foreground">No members on this page.</p>}
      {members.data?.members.map((member) => <div key={member.id} className="space-y-2 rounded-lg border bg-card p-4">
        <Link to="/members/$id" params={{ id: member.id }} className="font-medium text-primary underline">{member.name || "Member"}</Link>
        <p className="break-all text-sm">{member.email}</p>
        <p className="text-xs text-muted-foreground">{member.country || "Country not added"} · Joined {new Date(member.createdAt).toLocaleDateString()} · {member.banned ? "Banned" : member.confirmed ? "Verified" : "Unverified"}</p>
        {member.id !== me.data?.id && <div className="flex flex-wrap gap-2"><Button size="sm" variant="destructive" disabled={busyId !== null || member.banned} onClick={() => banProfile(member.id)}>Ban account</Button><Button size="sm" variant="outline" disabled={busyId !== null} onClick={() => removeProfile(member.id)}>Remove profile</Button></div>}
      </div>)}
      <div className="flex items-center justify-between gap-3"><Button variant="outline" disabled={page === 1 || members.isFetching} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-sm text-muted-foreground">Page {page}</span><Button variant="outline" disabled={!members.data?.hasNext || members.isFetching} onClick={() => setPage(page + 1)}>Next</Button></div>
      <h1 className="font-display text-2xl text-primary">Reports</h1>
      {reports.isError && <p role="alert" className="text-sm text-destructive">Could not load reports.</p>}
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
               {r.posts && <Button size="sm" variant="destructive" onClick={() => { if (r.posts) void deletePost(r.posts.id, r.posts.media_path); }}>Delete post</Button>}
               {ownerId && ownerId !== me.data?.id && <><Button size="sm" variant="destructive" disabled={busyId !== null} onClick={() => banProfile(ownerId)}>Ban account</Button><Button size="sm" variant="outline" disabled={busyId !== null} onClick={() => removeProfile(ownerId)}>Remove profile</Button></>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
