// Free, key-free answers for general questions: small talk rules, a public dictionary and Wikipedia.
const SMALL_TALK: [RegExp, string][] = [
  [/^(hi|hello|hey|salam|assalamu|হাই|হ্যালো)\b/i, "Hello! Ask me any question — a word meaning, a topic, a person or a place — or upload a PDF to study."],
  [/\b(who are you|your name|what are you)\b/i, "I'm the GlobalMeet study helper. I answer from free public sources like Wikipedia and a dictionary, without any paid AI."],
  [/\b(thank|thanks|ধন্যবাদ)\b/i, "You're welcome! Keep learning."],
  [/^(how are you)\b/i, "I'm doing well, thanks! What would you like to learn today?"],
];

export function smallTalk(q: string) {
  const t = q.trim();
  return SMALL_TALK.find(([re]) => re.test(t))?.[1];
}

/** Pulls the topic out of a question such as "What is photosynthesis?". */
export function topicOf(q: string) {
  return q.trim().replace(/[?!.।]+$/g, "")
    .replace(/^(please\s+)?(tell me about|explain|define|describe|what is the meaning of|meaning of|what (is|are|was|were)( an?| the)?|who (is|was|are|were)|where (is|was)|when (is|was|did)|how does|how do)\s+/i, "")
    .trim();
}

async function dictionary(word: string) {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!res.ok) return null;
  const data: unknown = await res.json();
  if (!Array.isArray(data) || !data[0]) return null;
  const entry = data[0] as { word: string; phonetic?: string; meanings?: { partOfSpeech: string; definitions: { definition: string; example?: string }[] }[] };
  const lines = (entry.meanings ?? []).slice(0, 3).map((m) => {
    const d = m.definitions[0];
    return d ? `- *${m.partOfSpeech}* — ${d.definition}${d.example ? `\n  - Example: "${d.example}"` : ""}` : "";
  }).filter(Boolean);
  return lines.length ? `## ${entry.word}${entry.phonetic ? ` ${entry.phonetic}` : ""}\n\n${lines.join("\n")}\n\n*Source: Free Dictionary*` : null;
}

async function wikipedia(topic: string) {
  const search = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=1&format=json&origin=*`);
  if (!search.ok) return null;
  const s = (await search.json()) as { query?: { search?: { title: string }[] } };
  const title = s.query?.search?.[0]?.title;
  if (!title) return null;
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  if (!res.ok) return null;
  const p = (await res.json()) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } };
  if (!p.extract) return null;
  const link = p.content_urls?.desktop?.page;
  return `## ${p.title ?? title}\n\n${p.extract}\n\n*Source: ${link ? `[Wikipedia](${link})` : "Wikipedia"}*`;
}

export async function generalAnswer(question: string): Promise<string> {
  const talk = smallTalk(question);
  if (talk) return talk;
  const topic = topicOf(question);
  if (!topic) return "Please type a question.";
  try {
    if (/^[a-z-]+$/i.test(topic)) { const d = await dictionary(topic); if (d) return d; }
    const w = await wikipedia(topic);
    if (w) return w;
  } catch { return "Could not reach the free knowledge sources. Check your internet connection and try again."; }
  return "I couldn't find an answer. Try fewer, clearer words — for example \"photosynthesis\" or \"Who was Newton?\".";
}
