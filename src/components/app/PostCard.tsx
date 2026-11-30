import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSignedUrl } from "@/lib/app-data";
import { ReportDialog } from "./ReportDialog";
import { BlockButton } from "./BlockButton";
import type { FeedPost } from "./posts";
import { Avatar } from "./Avatar";

function Media({ path, type }: { path: string; type: string | null }) {
  const url = useSignedUrl(path);
  if (!url.data) return <div className="aspect-video w-full animate-pulse rounded-lg bg-muted" />;
  return type === "video" ? (
    <video src={url.data} controls preload="metadata" className="w-full rounded-lg bg-muted" />
  ) : (
    <img src={url.data} alt="" loading="lazy" className="w-full rounded-lg bg-muted object-cover" />
  );
}

function Comments({ postId, myId }: { postId: string; myId: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const comments = useQuery({
    queryKey: ["comments", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, content, created_at, user_id, profiles(name)")
        .eq("post_id", postId)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  async function add() {
    const content = text.trim();
    if (!content) return;
    const { error } = await supabase.from("comments").insert({ post_id: postId, user_id: myId, content: content.slice(0, 1000) });
    if (error) return void toast.error("Could not add the comment");
    setText("");
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  async function remove(id: string) {
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) return void toast.error("Could not delete the comment");
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      {comments.data?.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
      {comments.data?.map((c) => (
        <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
          <p className="min-w-0 break-words"><span className="font-semibold">{c.profiles?.name || "Member"}</span> {c.content}</p>
          {c.user_id === myId && (
            <button onClick={() => remove(c.id)} aria-label="Delete comment" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></button>
          )}
        </div>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Write a comment…" aria-label="Comment" />
        <Button type="submit" size="sm" disabled={!text.trim()}>Send</Button>
      </form>
    </div>
  );
}

export function PostCard({ post, myId }: { post: FeedPost; myId: string | null }) {
  const qc = useQueryClient();
  const [showComments, setShowComments] = useState(false);
  const liked = post.likes.some((l) => l.user_id === myId);
  const commentCount = post.comments[0]?.count ?? 0;
  const mine = post.user_id === myId;
  const author = post.profiles?.name || "Member";

  async function toggleLike() {
    if (!myId) return void toast("Sign up to like posts", { description: "Create a free GlobalMeet account to join in." });
    const { error } = liked
      ? await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", myId)
      : await supabase.from("likes").insert({ post_id: post.id, user_id: myId });
    if (error) toast.error("Could not update like");
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  async function deletePost() {
    if (!window.confirm("Delete this post?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", post.id);
    if (error) return void toast.error("Could not delete the post");
    if (post.media_path) await supabase.storage.from("media").remove([post.media_path]);
    toast.success("Post deleted");
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  return (
    <article className="rounded-xl border bg-card p-4 shadow-card">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <Avatar path={post.profiles?.avatar_path ?? null} name={author} />
        <div className="min-w-0">
          {myId ? (
            <Link to="/members/$id" params={{ id: post.user_id }} className="block truncate font-semibold text-primary">{author}</Link>
          ) : (
            <p className="truncate font-semibold text-primary">{author}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {post.profiles?.country ? `${post.profiles.country} · ` : ""}{new Date(post.created_at).toLocaleString()}
          </p>
        </div>
        {mine ? (
          <Button variant="ghost" size="sm" onClick={deletePost} className="text-muted-foreground"><Trash2 className="size-4" /> Delete</Button>
        ) : <span />}
      </header>
      {post.content && <p className="mt-3 whitespace-pre-wrap break-words">{post.content}</p>}
      {post.media_path && <div className="mt-3"><Media path={post.media_path} type={post.media_type} /></div>}
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" onClick={toggleLike} aria-pressed={liked} className={liked ? "text-accent" : "text-muted-foreground"}>
          <Heart className={liked ? "size-4 fill-current" : "size-4"} /> {post.likes.length}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => (myId ? setShowComments((v) => !v) : toast("Sign up to read and write comments", { description: "Create a free GlobalMeet account to join in." }))} className="text-muted-foreground">
          <MessageCircle className="size-4" /> {commentCount}
        </Button>
        {!mine && myId && (
          <div className="ml-auto flex">
            <ReportDialog myId={myId} target={{ postId: post.id }} />
            <BlockButton myId={myId} otherId={post.user_id} name={author} />
          </div>
        )}
      </div>
      {showComments && myId && <Comments postId={post.id} myId={myId} />}
    </article>
  );
}
