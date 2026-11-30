import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/app-data";
import { usePenPals, linkWith } from "@/components/app/pals";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({
    meta: [
      { title: "Messages — GlobalMeet" },
      { name: "description", content: "Direct messages with your pen pals." },
      { property: "og:title", content: "Messages — GlobalMeet" },
      { property: "og:description", content: "Direct messages with your pen pals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesPage,
});

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
}

function MessagesPage() {
  const me = useMe();
  const pals = usePenPals();
  const queryClient = useQueryClient();
  const [activePalId, setActivePalId] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const members = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, name, country").limit(200);
      return data ?? [];
    },
  });

  const myId = me.data?.id;

  const acceptedPals = (members.data ?? []).filter((m) => {
    if (m.id === myId) return false;
    const link = linkWith(pals.data, m.id);
    return link?.status === "accepted";
  });

  const activePal = acceptedPals.find((p) => p.id === activePalId);

  const messagesQuery = useQuery({
    queryKey: ["messages", activePalId],
    enabled: !!myId && !!activePalId,
    queryFn: async () => {
      if (!myId || !activePalId) return [];
      const { data, error } = await supabase
        .from("direct_messages")
        .select("id, sender_id, receiver_id, content, created_at")
        .or(
          `and(sender_id.eq.${myId},receiver_id.eq.${activePalId}),and(sender_id.eq.${activePalId},receiver_id.eq.${myId})`
        )
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data as Message[]) ?? [];
    },
  });

  useEffect(() => {
    if (!myId || !activePalId) return;
    const channel = supabase
      .channel(`chat_${activePalId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const newMsg = payload.new as Message;
          if (
            (newMsg.sender_id === myId && newMsg.receiver_id === activePalId) ||
            (newMsg.sender_id === activePalId && newMsg.receiver_id === myId)
          ) {
            queryClient.setQueryData<Message[]>(["messages", activePalId], (old) => [
              ...(old ?? []),
              newMsg,
            ]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, activePalId, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesQuery.data]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim() || !myId || !activePalId || sending) return;

    setSending(true);
    const contentToSend = inputText.trim();
    setInputText("");

    const { error } = await supabase.from("direct_messages").insert({
      sender_id: myId,
      receiver_id: activePalId,
      content: contentToSend,
    });

    setSending(false);
    if (error) {
      toast.error("Failed to send message");
      setInputText(contentToSend);
    }
  }

  if (!me.data) return null;

  return (
    <div className="flex h-[calc(100vh-10rem)] flex-col rounded-xl border bg-card shadow-card">
      {!activePal ? (
        <div className="flex flex-1 flex-col overflow-y-auto p-4">
          <h2 className="mb-4 font-display text-xl text-primary">Pen Pal Chats</h2>
          {acceptedPals.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <p className="text-muted-foreground">You have no accepted pen pals yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Accept or connect with pen pals to start chatting.</p>
            </div>
          ) : (
            <ul className="divide-y">
              {acceptedPals.map((pal) => (
                <li
                  key={pal.id}
                  onClick={() => setActivePalId(pal.id)}
                  className="flex cursor-pointer items-center justify-between py-3 px-2 transition-colors hover:bg-muted/50 rounded-lg"
                >
                  <div>
                    <p className="font-semibold text-primary">{pal.name || "Pen Pal"}</p>
                    <p className="text-xs text-muted-foreground">{pal.country || "Global"}</p>
                  </div>
                  <span className="text-xs text-primary font-medium">Chat &rarr;</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3">
            <button
              onClick={() => setActivePalId(null)}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <p className="font-semibold text-primary">{activePal.name || "Pen Pal"}</p>
              <p className="text-xs text-muted-foreground">{activePal.country || "Global"}</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messagesQuery.data?.length === 0 && (
              <p className="text-center text-xs text-muted-foreground py-10">
                Say hello! Send your first message to {activePal.name}.
              </p>
            )}
            {messagesQuery.data?.map((msg) => {
              const isMine = msg.sender_id === myId;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                      isMine
                        ? "bg-primary text-primary-foreground rounded-br-xs"
                        : "bg-muted text-foreground rounded-bl-xs"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    <span
                      className={`block text-[10px] mt-1 ${
                        isMine ? "text-primary-foreground/70" : "text-muted-foreground"
                      }`}
                    >
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t p-3 bg-card">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Message ${activePal.name || "Pen Pal"}...`}
              className="flex-1 rounded-full border bg-background px-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              className="flex items-center justify-center rounded-full bg-primary p-2 text-primary-foreground disabled:opacity-50"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
