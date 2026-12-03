import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { BookOpen, Download, FileText, HelpCircle, ListChecks, Paperclip, Send, Sparkles, X } from "lucide-react";
import Markdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { validStudyFile } from "@/lib/study";
import { buildStudy, type StudyMode } from "@/lib/smart-study";
import { generalAnswer } from "@/lib/general-answer";

export const Route = createFileRoute("/_authenticated/study")({
  head: () => ({ meta: [
    { title: "Study Guide — GlobalMeet" },
    { name: "description", content: "Turn your PDFs or chapter text into notes, summaries, vocabulary and quizzes." },
    { property: "og:title", content: "Study Guide — GlobalMeet" },
    { property: "og:description", content: "Notes, summaries, vocabulary and quizzes from your study material." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: StudyPage,
});

const MODES: { id: Exclude<StudyMode, "ask">; label: string; icon: typeof BookOpen }[] = [
  { id: "notes", label: "Notes", icon: FileText },
  { id: "summary", label: "Summary", icon: Sparkles },
  { id: "vocabulary", label: "Vocabulary", icon: BookOpen },
  { id: "quiz", label: "Quiz", icon: ListChecks },
];

async function readPdf(file: File): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
  }
  return pages;
}

type Result = { title: string; content: string };
function StudyPage() {
  const [pages, setPages] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [pasted, setPasted] = useState("");
  const [question, setQuestion] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const material = pages.length ? pages : pasted.trim() ? [pasted] : [];

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!validStudyFile(file)) { toast.error("Choose a PDF up to 25 MB."); return; }
    setReading(true);
    try { setPages(await readPdf(file)); setFileName(file.name); setResults([]); }
    catch { toast.error("Could not read this PDF."); }
    finally { setReading(false); }
  }

  const [asking, setAsking] = useState(false);
  async function run(mode: StudyMode, title: string) {
    if (mode === "ask" && !material.length) {
      setAsking(true);
      const content = await generalAnswer(question);
      setResults((r) => [{ title, content }, ...r]); setQuestion(""); setAsking(false);
      return;
    }
    if (!material.length) { toast.error("Upload a PDF or paste chapter text first."); return; }
    setResults((r) => [{ title, content: buildStudy(mode, material, question) }, ...r]);
  }

  function download() {
    const notes = results.map((r) => `# ${r.title}\n\n${r.content}`).join("\n\n---\n\n");
    const url = URL.createObjectURL(new Blob([notes], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "GlobalMeet-study-notes.md"; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="space-y-5">
    <header className="flex items-start justify-between gap-3 border-b pb-4">
      <div className="min-w-0"><BookOpen className="mb-2 size-7 text-accent" /><h1 className="font-display text-2xl text-primary">Study Guide</h1><p className="text-sm text-muted-foreground">Works on your device — your material never leaves it.</p></div>
      <Button variant="ghost" size="icon" title="Download notes" aria-label="Download notes" onClick={download} disabled={!results.length}><Download className="size-5" /></Button>
    </header>
    <div className="flex min-h-12 items-center justify-between gap-2 border-y py-2">
      <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Upload study PDF" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <Button variant="ghost" size="sm" disabled={reading} onClick={() => fileInput.current?.click()} className="min-w-0"><Paperclip className="size-4 shrink-0" /><span className="truncate">{reading ? "Reading PDF…" : fileName ? `${fileName} · ${pages.length} pages` : "Upload PDF"}</span></Button>
      {fileName ? <Button variant="ghost" size="icon" aria-label="Remove PDF" onClick={() => { setPages([]); setFileName(""); setResults([]); }}><X className="size-4" /></Button> : <span className="shrink-0 text-xs text-muted-foreground">PDF · 25 MB max</span>}
    </div>
    {!fileName && <div className="space-y-1"><Label htmlFor="study-text">Or paste chapter text</Label><Textarea id="study-text" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste a chapter or passage…" className="min-h-28" /></div>}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Study tools">
      {MODES.map((m) => <Button key={m.id} variant="outline" onClick={() => void run(m.id, m.label)} disabled={reading}><m.icon className="size-4" />{m.label}</Button>)}
    </div>
    <form onSubmit={(e) => { e.preventDefault(); if (question.trim()) void run("ask", `Q: ${question.trim()}`); }} className="space-y-2">
      <Label htmlFor="study-question">Ask anything</Label><p className="text-xs text-muted-foreground">{material.length ? "Answers come from your material." : "No PDF? Answers come from Wikipedia and a dictionary."}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><Textarea id="study-question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={material.length ? "What does chapter 1 say about…" : "What is photosynthesis?"} className="min-h-12" maxLength={500} /><Button type="submit" disabled={!question.trim() || reading || asking} aria-label="Ask"><Send className="size-4" /></Button></div>
    </form>
    <section aria-label="Study results" aria-live="polite" className="space-y-6">
      {!results.length && <div className="py-10 text-center"><HelpCircle className="mx-auto mb-3 size-10 text-muted-foreground" /><p className="text-sm text-muted-foreground">Add material, then pick a tool.</p></div>}
      {results.map((r, i) => <article key={results.length - i} className="study-markdown min-w-0 break-words border-b pb-5"><p className="mb-2 text-xs font-semibold text-muted-foreground">{r.title}</p><Markdown>{r.content}</Markdown></article>)}
    </section>
  </div>;
}
