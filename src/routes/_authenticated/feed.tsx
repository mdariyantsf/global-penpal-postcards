import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_UPLOAD_BYTES, useMe } from "@/lib/app-data";
import { fetchPosts } from "@/components/app/posts";
import { PostCard } from "@/components/app/PostCard";

export const Route = createFileRoute("/_authenticated/feed")({
  head: () => ({
    meta: [
      { title: "Feed — GlobalMeet" },
      { name: "description", content: "Posts from students on GlobalMeet." },
      { property: "og:title", content: "Feed — GlobalMeet" },
      { property: "og:description", content: "Posts from students on GlobalMeet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FeedPage,
});

function Composer({ myId }: { myId: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) return void toast.error("Only images and videos are allowed");
    if (f.size > MAX_UPLOAD_BYTES) return void toast.error("Files must be 25 MB or smaller");
    setFile(f);
  }

  async function submit() {
    const content = text.trim();
    if (!content && !file) return;
    setBusy(true);
    try {
      let media_path: string | null = null;
      let media_type: "image" | "video" | null = null;
      if (file) {
        const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        media_path = `${myId}/${crypto.randomUUID()}.${ext}`;
        media_type = file.type.startsWith("video/") ? "video" : "image";
        const { error } = await supabase.storage.from("media").upload(media_path, file, { contentType: file.type });
        if (error) return void toast.error("Upload failed. Use an image or video up to 25 MB.");
      }
      const { error } = await supabase.from("posts").insert({ user_id: myId, content: content.slice(0, 2000), media_path, media_type });
      if (error) {
        if (media_path) await supabase.storage.from("media").remove([media_path]);
        return void toast.error("Could not publish the post");
      }
      setText("");
      setFile(null);
      qc.invalidateQueries({ queryKey: ["posts"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Share something with the world…" aria-label="New post" className="min-h-20 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0" />
      {file && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-sm">
          <span className="min-w-0 truncate">{file.name}</span>
          <button onClick={() => setFile(null)} aria-label="Remove file"><X className="size-4" /></button>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between">
        <input ref={inputRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()} className="text-muted-foreground">
          <ImagePlus className="size-4" /> Photo or video
        </Button>
        <Button size="sm" onClick={submit} disabled={busy || (!text.trim() && !file)}>{busy ? "Posting…" : "Post"}</Button>
      </div>
    </div>
  );
}

function FeedPage() {
  const me = useMe();
  const posts = useQuery({ queryKey: ["posts"], queryFn: () => fetchPosts() });
  if (!me.data) return null;
  return (
    <div className="space-y-4">
      <Composer myId={me.data.id} />
      {posts.isLoading && <p className="text-center text-sm text-muted-foreground">Loading posts…</p>}
      {posts.isError && <p className="text-center text-sm text-destructive">Could not load posts.</p>}
      {posts.data?.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="font-display text-xl text-primary">No posts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Be the first to say hello to the world.</p>
        </div>
      )}
      {posts.data?.map((p) => <PostCard key={p.id} post={p} myId={me.data!.id} />)}
    </div>
  );
}
