import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Compass, Copy, Download, FileText, Image, Plus, Save, Video, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton, messagesToMarkdown } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { supabase } from "@/integrations/supabase/client";
import { guideHistoryOptions, saveGuideMessage, uploadGuideFile } from "@/lib/ai-guide-data";
import { streamGuide, validGuideFile, type GuideMessage } from "@/lib/ai-guide";
import { extractGuideFile } from "@/lib/ai-guide-files";

type Attachment = { id: string; file: File; text: string; path?: string };

function GuideMark({ large = false }: { large?: boolean }) {
  return <div aria-hidden="true" className={`relative grid shrink-0 place-items-center border-2 border-primary text-primary ${large ? "size-16" : "size-10"}`}>
    <span className={`font-display font-bold ${large ? "text-4xl" : "text-2xl"}`}>G</span>
    <Compass className={`absolute -bottom-2 -right-2 bg-background text-accent ${large ? "size-6" : "size-4"}`} />
  </div>;
}

function SavedAttachment({ path, name, mediaType }: { path: string; name: string; mediaType: string }) {
  const signed = useQuery({
    queryKey: ["ai-guide-file", path], staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("ai-guide").createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  const Icon = mediaType.startsWith("image/") ? Image : mediaType.startsWith("video/") ? Video : FileText;
  return <div className="max-w-full space-y-2">
    {signed.data && mediaType.startsWith("image/") && <img src={signed.data} alt={name} className="max-h-60 max-w-full rounded-md object-contain" />}
    {signed.data && mediaType.startsWith("video/") && <video controls preload="metadata" src={signed.data} className="max-h-60 w-full rounded-md" />}
    <Button asChild variant="secondary" size="sm" className="max-w-full">
      <a href={signed.data ?? undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!signed.data}><Icon className="shrink-0" /><span className="truncate">{name}</span><Download className="shrink-0" /></a>
    </Button>
    {signed.isError && <p className="text-xs">Attachment unavailable.</p>}
  </div>;
}

export function AIGuide({ initialMessages, userId }: { initialMessages: GuideMessage[]; userId: string }) {
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [status, setStatus] = useState<"ready" | "submitted" | "streaming" | "error">("ready");
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  const [unsaved, setUnsaved] = useState<GuideMessage | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const qc = useQueryClient();
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => { textarea.current?.focus(); }, []);

  function cache(next: GuideMessage[]) {
    qc.setQueryData(guideHistoryOptions().queryKey, { userId, messages: next });
  }

  async function pick(files: FileList | null) {
    if (!files || busyRef.current) return;
    for (const file of Array.from(files)) {
      if (!validGuideFile(file)) { toast.error("Choose a PDF, JPG, PNG, WebP, GIF, MP4, WebM or MOV up to 25 MB."); continue; }
      setReading(file.name);
      let text = "";
      try { text = await extractGuideFile(file); }
      catch { toast.warning("Could not read text from this file. You can attach it, but the AI cannot see its contents."); }
      if (!text.trim()) toast.warning("No readable text found. Describe the attachment in your message.");
      if (text.length > 12000) toast.warning("Only the first part of this file's text fits in the AI's context.");
      setAttachments((previous) => [...previous, { id: crypto.randomUUID(), file, text: text.slice(0, 12000) }]);
    }
    setReading("");
    textarea.current?.focus();
  }

  async function send() {
    if (busyRef.current || reading || unsaved || (!input.trim() && !attachments.length)) return;
    busyRef.current = true;
    setStatus("submitted"); setError("");
    const question = input.trim() || "Help me with the readable text in this attachment.";
    const userMessage: GuideMessage = { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: question }] };
    const prior = messages;
    setMessages([...prior, userMessage]);
    textarea.current?.focus();
    let userSaved = false;
    let completeMessages = [...prior, userMessage];
    let assistant: GuideMessage | null = null;
    const abort = new AbortController(); controller.current = abort;
    try {
      const prepared: Attachment[] = [];
      for (const attachment of attachments) {
        const path = attachment.path ?? await uploadGuideFile(userId, attachment.file);
        prepared.push({ ...attachment, path });
        setAttachments((current) => current.map((a) => a.id === attachment.id ? { ...a, path } : a));
        userMessage.parts.push({ type: "file", filename: attachment.file.name, mediaType: attachment.file.type, url: path });
        if (attachment.text.trim()) userMessage.parts.push({ type: "data-attachment", data: { name: attachment.file.name, text: attachment.text } });
      }
      // Persist the user before starting inference: a failed insert never bills a generation.
      await saveGuideMessage(userId, userMessage); userSaved = true;
      completeMessages = [...prior, userMessage];
      setMessages(completeMessages); cache(completeMessages);
      setInput(""); setAttachments([]);
      if (abort.signal.aborted) throw new DOMException("Stopped", "AbortError");
      assistant = { id: crypto.randomUUID(), role: "assistant", parts: [] };
      const assistantId = assistant.id;
      setMessages([...completeMessages, assistant]);
      const text = await streamGuide(completeMessages, abort.signal, (content) => {
        setStatus("streaming");
        setMessages([...completeMessages, { id: assistantId, role: "assistant", parts: [{ type: "text", text: content }] }]);
      });
      assistant = { id: assistantId, role: "assistant", parts: [{ type: "text", text }] };
      const finished = [...completeMessages, assistant];
      setMessages(finished);
      try { await saveGuideMessage(userId, assistant); cache(finished); }
      catch (saveError) { setUnsaved(assistant); throw saveError; }
      setStatus("ready");
    } catch (failure) {
      if (!userSaved) setMessages(prior);
      setError(abort.signal.aborted ? "Stopped. Partial output stays on this page; no request was resent." : failure instanceof Error ? failure.message : "The AI could not answer. No request was resent.");
      setStatus("error");
    } finally { controller.current = null; busyRef.current = false; textarea.current?.focus(); }
  }

  async function saveAgain() {
    if (!unsaved || busyRef.current) return;
    busyRef.current = true;
    try { await saveGuideMessage(userId, unsaved); cache(messages); setUnsaved(null); setError(""); setStatus("ready"); }
    catch { setError("Still unable to save. Keep this page open and try Save again."); }
    finally { busyRef.current = false; textarea.current?.focus(); }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([messagesToMarkdown(messages)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "GlobalMeet-AI-Guide.md"; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="flex h-[calc(100dvh-12rem)] min-h-[28rem] flex-col gap-4">
    <header className="flex shrink-0 items-center justify-between gap-3 border-b pb-4">
      <div className="flex min-w-0 items-center gap-3"><GuideMark /><div><h1 className="font-display text-2xl text-primary">AI Guide</h1><p className="text-xs text-muted-foreground">GlobalMeet · Pollinations</p></div></div>
      <Button variant="ghost" size="icon" title="Download conversation" aria-label="Download conversation" onClick={download} disabled={!messages.length}><Download /></Button>
    </header>
    <Conversation className="min-h-0" aria-label="AI Guide conversation">
      <ConversationContent className="gap-6 px-0 py-3">
        {!messages.length && <ConversationEmptyState className="min-h-56"><GuideMark large /><h2 className="mt-4 font-display text-2xl text-primary">Hello, I'm your AI Guide.</h2></ConversationEmptyState>}
        {messages.map((message) => <Message key={message.id} from={message.role} className="max-w-full">
          <p className={`text-xs font-semibold text-muted-foreground ${message.role === "user" ? "text-right" : ""}`}>{message.role === "user" ? "You" : "AI Guide"}</p>
          <MessageContent className="break-words group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
            {message.parts.map((part, index) => part.type === "text" ? <MessageResponse key={index} isAnimating={busy && message.role === "assistant" && message.id === messages.at(-1)?.id}>{part.text}</MessageResponse> : part.type === "file" ? <SavedAttachment key={index} path={part.url} name={part.filename ?? "Attachment"} mediaType={part.mediaType} /> : null)}
          </MessageContent>
          {message.role === "assistant" && message.parts.some((p) => p.type === "text") && <MessageActions><MessageAction tooltip="Copy answer" onClick={() => { void navigator.clipboard.writeText(message.parts.filter((p) => p.type === "text").map((p) => p.text).join("\n")).then(() => toast.success("Copied"), () => toast.error("Could not copy")); }}><Copy /></MessageAction></MessageActions>}
        </Message>)}
        {status === "submitted" && <div role="status" className="text-sm text-muted-foreground"><Shimmer>Thinking…</Shimmer></div>}
      </ConversationContent>
      <ConversationScrollButton />
    </Conversation>
    <div className="shrink-0 space-y-2">
      {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><p className="min-w-0 flex-1">{error}</p>{unsaved && <Button variant="outline" size="sm" onClick={() => void saveAgain()}><Save />Save answer</Button>}</div>}
      <PromptInput onSubmit={() => void send()} className="rounded-lg bg-card">
        {attachments.length > 0 && <div className="flex w-full flex-wrap gap-2 px-3 pt-3">{attachments.map((a) => <div key={a.id} className="flex max-w-full items-center gap-1 rounded-md border px-2 py-1 text-xs"><FileText className="size-3 shrink-0" /><span className="max-w-48 truncate">{a.file.name}</span><Button variant="ghost" size="icon-sm" disabled={busy} aria-label={`Remove ${a.file.name}`} onClick={() => setAttachments((current) => current.filter((item) => item.id !== a.id))}><X /></Button></div>)}</div>}
        <PromptInputTextarea ref={textarea} aria-label="Message AI Guide" placeholder="Message AI Guide…" value={input} onChange={(e) => setInput(e.target.value)} maxLength={4000} className="min-h-16" />
        <PromptInputFooter>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" disabled={busy || !!reading} aria-label="Add attachment" title="Add attachment"><Plus /></Button></DropdownMenuTrigger><DropdownMenuContent align="start">
            {[{ label: "PDF", accept: "application/pdf", icon: FileText }, { label: "Image", accept: "image/jpeg,image/png,image/webp,image/gif", icon: Image }, { label: "Video", accept: "video/mp4,video/webm,video/quicktime", icon: Video }].map((item) => <DropdownMenuItem key={item.label} onSelect={() => { if (fileInput.current) { fileInput.current.accept = item.accept; fileInput.current.click(); } }}><item.icon />{item.label}</DropdownMenuItem>)}
          </DropdownMenuContent></DropdownMenu>
          <span role="status" className="min-w-0 truncate text-xs text-muted-foreground">{reading ? `Reading ${reading}…` : "25 MB per file"}</span>
          <PromptInputSubmit status={status} disabled={!busy && (!!reading || !!unsaved || (!input.trim() && !attachments.length))} onStop={() => controller.current?.abort()} />
        </PromptInputFooter>
      </PromptInput>
      <input ref={fileInput} type="file" multiple className="hidden" aria-label="Upload AI Guide attachment" onChange={(e) => { const files = e.target.files; void pick(files); e.target.value = ""; }} />
      <p className="text-[11px] leading-relaxed text-muted-foreground">Messages and extracted text go to Pollinations. Free limit: one reply per 45 seconds, up to 100 per day per IP. Images: text only. Videos: text from 3 frames, no audio.</p>
    </div>
  </div>;
}