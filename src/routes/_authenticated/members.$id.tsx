import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/app-data";
import { usePenPals, linkWith } from "@/components/app/pals";
import { PalActions } from "@/components/app/PalActions";
import { ReportDialog } from "@/components/app/ReportDialog";
import { BlockButton } from "@/components/app/BlockButton";
import { fetchPosts } from "@/components/app/posts";
import { PostCard } from "@/components/app/PostCard";
import { Avatar } from "@/components/app/Avatar";

export const Route = createFileRoute("/_authenticated/members/$id")({
  head: () => ({ meta: [{ title: "Member — GlobalMeet" }, { name: "description", content: "A GlobalMeet member profile." }, { property: "og:title", content: "Member — GlobalMeet" }, { property: "og:description", content: "A GlobalMeet member profile." }, { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary" }] }),
  component: MemberPage,
});

function MemberPage() {
  const { id } = Route.useParams();
  const me = useMe();
  const navigate = useNavigate();
  const pals = usePenPals();
  const profile = useQuery({ queryKey: ["profile", id], queryFn: async () => (await supabase.from("profiles").select("*").eq("id", id).maybeSingle()).data });
  const posts = useQuery({ queryKey: ["posts", id], queryFn: () => fetchPosts(id) });
  if (!me.data || profile.isLoading) return null;
  const p = profile.data;
  if (!p) return <p className="text-center text-muted-foreground">This profile is not available.</p>;
  const mine = p.id === me.data.id;
  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-5 shadow-card">
        <Avatar path={p.avatar_path} name={p.name || "Member"} className="mb-3 size-20 text-2xl" />
        <h1 className="font-display text-3xl text-primary">{p.name || "Member"}</h1>
        <p className="text-sm text-muted-foreground">{[p.country, p.language].filter(Boolean).join(" · ")}</p>
        {p.bio && <p className="mt-3 whitespace-pre-wrap">{p.bio}</p>}
        {p.interests && <p className="mt-2 text-sm"><span className="font-semibold">Interests:</span> {p.interests}</p>}
        {!mine && (
          <div className="mt-4 flex flex-wrap items-center gap-1">
            <PalActions myId={me.data.id} otherId={p.id} link={linkWith(pals.data, p.id)} />
            <ReportDialog myId={me.data.id} target={{ profileId: p.id }} />
            <BlockButton myId={me.data.id} otherId={p.id} name={p.name} onBlocked={() => navigate({ to: "/members" })} />
          </div>
        )}
      </section>
      {posts.data?.length === 0 && <p className="text-center text-sm text-muted-foreground">No posts yet.</p>}
      {posts.data?.map((post) => <PostCard key={post.id} post={post} myId={me.data!.id} />)}
    </div>
  );
}
