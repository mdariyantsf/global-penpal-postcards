import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { BookOpen, Download, FileText, LoaderCircle, Paperclip, Send, X } from "lucide-react";
import Markdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { studyGuide } from "@/lib/study.functions";
import { validStudyFile, type StudyRequest } from "@/lib/study";

export const Route = createFileRoute("/_authenticated/study")({
  head: () => ({ meta: [
    { title: "AI Study Guide — GlobalMeet" },
    { name: "description", content: "Learn from your PDFs chapter by chapter and create revision notes with the GlobalMeet study tutor." },
    { property: "og:title", content: "AI Study Guide — GlobalMeet" },
    { property: "og:description", content: "Personal chapter lessons and revision notes from your study material." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: StudyPage,
});

type Turn = { role: "user" | "assistant"; content: string };
function StudyPage() {
  const generate = useServerFn(studyGuide);
  const [question, setQuestion] = useState("");
  const [pdf, setPdf] = useState<StudyRequest["pdf"]>();
  const [language, setLanguage] = useState<StudyRequest["language"]>("English");
  const [mode, setMode] = useState<StudyRequest["mode"]>("lesson");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!validStudyFile(file)) { toast.error("Choose a PDF up to 25 MB."); return; }
    setReading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("This file is not a valid PDF.");
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => { if (typeof reader.result === "string") resolve(reader.result.split(",")[1] ?? ""); else reject(new Error("Could not read PDF")); };
        reader.onerror = () => reject(new Error("Could not read PDF"));
        reader.readAsDataURL(file);
      });
      setPdf({ name: file.name, data }); setTurns([]); setError("");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not read PDF"); }
    finally { setReading(false); }
  }

  async function send(text: string) {
    if (busy || reading || !text.trim()) return;
    const history = turns.filter((t) => t.content).slice(-38);
    setBusy(true); setError("");
    setTurns([...history, { role: "user", content: text }, { role: "assistant", content: "" }]);
    let output = "";
    try {
      const response = await generate({ data: { question: text, language, mode, history, ...(pdf ? { pdf } : {}) } });
      if (!response.ok || !response.body) throw new Error("Could not connect to the study tutor.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let complete = false;
      while (true) {
        const chunk = await reader.read();
        buffer += decoder.decode(chunk.value, { stream: !chunk.done });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event: unknown = JSON.parse(line);
          if (!event || typeof event !== "object") continue;
          if ("error" in event && typeof event.error === "string") throw new Error(event.error);
          if ("done" in event && event.done === true) complete = true;
          if ("text" in event && typeof event.text === "string") {
            output += event.text;
            setTurns([...history, { role: "user", content: text }, { role: "assistant", content: output }]);
          }
        }
        if (chunk.done) break;
      }
      if (!complete) throw new Error("The lesson was interrupted. Any partial notes are preserved.");
      setQuestion("");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not finish the lesson."); }
    finally { setBusy(false); }
  }

  function download() {
    const notes = turns.map((t) => `## ${t.role === "user" ? "Question" : "Study guide"}\n\n${t.content}`).join("\n\n---\n\n");
    const url = URL.createObjectURL(new Blob([notes], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "GlobalMeet-study-notes.md"; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="space-y-5">
    <header className="flex items-start justify-between gap-3 border-b pb-4">
      <div><BookOpen className="mb-2 size-7 text-accent" /><h1 className="font-display text-2xl text-primary">AI Study Guide</h1></div>
      <Button variant="ghost" size="icon" title="Download notes" aria-label="Download notes" onClick={download} disabled={busy || !turns.some((t) => t.role === "assistant" && t.content)}><Download className="size-5" /></Button>
    </header>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex gap-1" role="group" aria-label="Study mode">
        <Button size="sm" variant={mode === "lesson" ? "default" : "outline"} aria-pressed={mode === "lesson"} onClick={() => setMode("lesson")} disabled={busy}><BookOpen className="size-4" />Learn</Button>
        <Button size="sm" variant={mode === "notes" ? "default" : "outline"} aria-pressed={mode === "notes"} onClick={() => setMode("notes")} disabled={busy}><FileText className="size-4" />Notes</Button>
      </div>
      <div className="space-y-1"><Label htmlFor="study-language">Lesson language</Label><select id="study-language" value={language} disabled={busy} onChange={(e) => setLanguage(e.target.value === "Bengali" ? "Bengali" : "English")} className="block rounded-md border bg-background px-3 py-2 text-sm"><option>English</option><option>Bengali</option></select></div>
    </div>
    <div className="flex min-h-12 items-center justify-between gap-2 border-y py-2">
      <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Upload study PDF" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <Button variant="ghost" size="sm" disabled={busy || reading} onClick={() => fileInput.current?.click()} className="min-w-0"><Paperclip className="size-4 shrink-0" /><span className="truncate">{reading ? "Reading PDF…" : pdf?.name ?? "Upload PDF"}</span></Button>
      {pdf ? <Button variant="ghost" size="icon" disabled={busy || reading} aria-label="Remove PDF" onClick={() => { setPdf(undefined); setTurns([]); }}><X className="size-4" /></Button> : <span className="shrink-0 text-xs text-muted-foreground">PDF · 25 MB max</span>}
    </div>
    <section aria-label="Study conversation" aria-live="polite" className="min-h-48 space-y-6">
      {!turns.length && <div className="py-10 text-center"><FileText className="mx-auto mb-3 size-10 text-muted-foreground" /><h2 className="font-display text-xl text-primary">Your next chapter</h2><p className="mt-2 text-sm text-muted-foreground">No lessons yet.</p></div>}
      {turns.map((turn, i) => <article key={i} className={turn.role === "user" ? "border-l-2 border-accent pl-4" : "study-markdown min-w-0 break-words"}><p className="mb-2 text-xs font-semibold text-muted-foreground">{turn.role === "user" ? "You" : "Study tutor"}</p>{turn.role === "assistant" ? turn.content ? <Markdown>{turn.content}</Markdown> : busy ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />Preparing your lesson…</p> : null : <p className="whitespace-pre-wrap text-sm">{turn.content}</p>}</article>)}
    </section>
    {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
    {turns.some((t) => t.role === "assistant" && t.content) && !busy && !error && <Button variant="outline" size="sm" onClick={() => void send(mode === "notes" ? "Create revision notes for the next chapter in order." : "Continue to the next part of the book in order.")}>Next chapter</Button>}
    <form onSubmit={(e) => { e.preventDefault(); void send(question); }} className="space-y-3 border-t pt-4">
      <Label htmlFor="study-question">What would you like to study?</Label>
      <Textarea id="study-question" placeholder="Explain chapter 1 step by step…" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={6000} disabled={busy} className="min-h-24" />
      <div className="flex items-center justify-between gap-3"><Button type="button" variant="ghost" size="sm" disabled={busy || !turns.length} onClick={() => { setTurns([]); setError(""); }}>New lesson</Button><Button type="submit" disabled={busy || reading || !question.trim()}><Send className="size-4" />{busy ? "Teaching…" : mode === "notes" ? "Create notes" : "Start learning"}</Button></div>
    </form>
  </div>;
}