// Offline study engine: runs entirely in the browser, no AI service or API key.
const STOP = new Set("a an the and or but if of to in on at by for with from as is are was were be been being this that these those it its into than then so such can could will would should may might must do does did have has had not no nor too very also which who whom whose what when where why how all any each few more most other some our your their his her they them we you i he she us my me there here about over under between through during before after above below up down out off again further once only own same just".split(" "));

export type Sentence = { text: string; page: number; score: number; index: number };
export type QuizItem = { question: string; options: string[]; answer: string };

export function words(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
}

export function splitSentences(pages: string[]): Sentence[] {
  const out: Sentence[] = [];
  pages.forEach((page, p) => {
    const parts = page.replace(/\s+/g, " ").split(/(?<=[.!?।])\s+/);
    for (const raw of parts) {
      const text = raw.trim();
      const n = words(text).length;
      if (n >= 4 && text.length <= 400) out.push({ text, page: p + 1, score: 0, index: out.length });
    }
  });
  return out;
}

export function keywords(pages: string[], limit = 12) {
  const freq = new Map<string, number>();
  for (const w of words(pages.join(" "))) if (!/^\d+$/.test(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([w, c]) => ({ word: w, count: c }));
}

function scored(pages: string[]) {
  const freq = new Map<string, number>();
  for (const w of words(pages.join(" "))) freq.set(w, (freq.get(w) ?? 0) + 1);
  return splitSentences(pages).map((s) => {
    const ws = words(s.text);
    return { ...s, score: ws.reduce((t, w) => t + (freq.get(w) ?? 0), 0) / Math.sqrt(ws.length) };
  });
}

/** Top sentences, returned in original reading order. */
export function summarize(pages: string[], count = 6) {
  return scored(pages).sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.index - b.index);
}

/** Sentences that best match a question, by shared words. */
export function answer(pages: string[], question: string, count = 3) {
  const q = new Set(words(question));
  if (!q.size) return [];
  return splitSentences(pages)
    .map((s) => ({ ...s, score: words(s.text).filter((w) => q.has(w)).length }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count);
}

/** Fill-in-the-blank questions built from key terms in the text. */
export function quiz(pages: string[], count = 5): QuizItem[] {
  const keys = keywords(pages, 30).map((k) => k.word);
  const items: QuizItem[] = [];
  const used = new Set<string>();
  for (const s of summarize(pages, 40)) {
    const term = keys.find((k) => !used.has(k) && new RegExp(`\\b${k}\\b`, "i").test(s.text));
    if (!term) continue;
    const distractors = keys.filter((k) => k !== term).slice(items.length, items.length + 3);
    if (distractors.length < 3) break;
    used.add(term);
    const options = [term, ...distractors].sort();
    items.push({ question: s.text.replace(new RegExp(`\\b${term}\\b`, "gi"), "_____"), options, answer: term });
    if (items.length >= count) break;
  }
  return items;
}

export type StudyMode = "notes" | "summary" | "vocabulary" | "quiz" | "ask";

export function buildStudy(mode: StudyMode, pages: string[], question = ""): string {
  if (!words(pages.join(" ")).length) return "No readable text was found. Scanned (image-only) PDFs cannot be read — paste the chapter text instead.";
  const cite = (s: Sentence) => (pages.length > 1 ? ` *(p. ${s.page})*` : "");
  if (mode === "summary") return `## Summary\n\n${summarize(pages, 6).map((s) => s.text + cite(s)).join(" ")}`;
  if (mode === "notes") {
    const key = keywords(pages, 8).map((k) => `**${k.word}**`).join(", ");
    return `## Revision notes\n\n**Key topics:** ${key || "—"}\n\n${summarize(pages, 12).map((s) => `- ${s.text}${cite(s)}`).join("\n")}`;
  }
  if (mode === "vocabulary") {
    const sents = splitSentences(pages);
    return `## Key vocabulary\n\n${keywords(pages, 12).map((k) => { const ex = sents.find((s) => new RegExp(`\\b${k.word}\\b`, "i").test(s.text)); return `- **${k.word}** (used ${k.count}×)${ex ? `\n  - Example: ${ex.text}` : ""}`; }).join("\n") || "Not enough repeated words to build a list."}`;
  }
  if (mode === "quiz") {
    const items = quiz(pages, 5);
    if (!items.length) return "The text is too short to build a quiz. Add more material.";
    return `## Practice quiz\n\n${items.map((q, i) => `**${i + 1}.** ${q.question}\n\n${q.options.map((o, j) => `${"abcd"[j]}) ${o}`).join("  ·  ")}`).join("\n\n")}\n\n---\n\n**Answers:** ${items.map((q, i) => `${i + 1}. ${q.answer}`).join(" · ")}`;
  }
  const hits = answer(pages, question);
  return hits.length ? `## From your material\n\n${hits.map((s) => `> ${s.text}${cite(s)}`).join("\n\n")}` : "No matching passage was found in your material. Try different words from the chapter.";
}
