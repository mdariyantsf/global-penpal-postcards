import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fetchPosts } from "@/components/app/posts";
import { PostCard } from "@/components/app/PostCard";

export const Route = createFileRoute("/explore")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Explore — GlobalMeet" },
      { name: "description", content: "See what students around the world share on GlobalMeet." },
      { property: "og:title", content: "Explore — GlobalMeet" },
      { property: "og:description", content: "See what students around the world share on GlobalMeet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/feed" });
  },
  component: ExplorePage,
});

function ExplorePage() {
  const posts = useQuery({ queryKey: ["posts", "guest"], queryFn: () => fetchPosts() });

  useEffect(() => {
    const remind = () => toast("Enjoying GlobalMeet?", { description: "Sign up to post, find pen pals and chat." });
    const id = window.setInterval(remind, 45_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="airmail-strip" />
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <span className="font-display text-2xl font-bold text-primary">GlobalMeet</span>
          <div className="flex shrink-0 gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/auth">Sign in</Link></Button>
            <Button asChild size="sm"><Link to="/auth" search={{ mode: "signup" }}>Sign up</Link></Button>
          </div>
        </div>
        <div className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
          You're browsing as a guest. <Link to="/auth" search={{ mode: "signup" }} className="font-semibold underline">Sign up</Link> to post, add pen pals and send messages.
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {posts.isLoading && <p className="text-center text-sm text-muted-foreground">Loading posts…</p>}
        {posts.isError && <p className="text-center text-sm text-destructive">Could not load posts.</p>}
        {posts.data?.length === 0 && (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="font-display text-xl text-primary">No posts yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Sign up and be the first to say hello.</p>
          </div>
        )}
        {posts.data?.map((p) => <PostCard key={p.id} post={p} myId={null} />)}
      </main>
    </div>
  );
}
