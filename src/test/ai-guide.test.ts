import { describe, expect, it, vi } from "vitest";
import { GUIDE_FILE_LIMIT, guideContext, guidePartsSchema, streamGuide, validGuideFile } from "@/lib/ai-guide";

describe("AI Guide files and context", () => {
  it("accepts PDF attachments", () => expect(validGuideFile({ type: "application/pdf", size: 100 })).toBe(true));
  it("accepts image attachments", () => expect(validGuideFile({ type: "image/png", size: 100 })).toBe(true));
  it("accepts video attachments", () => expect(validGuideFile({ type: "video/mp4", size: 100 })).toBe(true));
  it("enforces the 25 MB file limit", () => {
    expect(GUIDE_FILE_LIMIT).toBe(25 * 1024 * 1024);
    expect(validGuideFile({ type: "image/png", size: GUIDE_FILE_LIMIT })).toBe(true);
    expect(validGuideFile({ type: "image/png", size: GUIDE_FILE_LIMIT + 1 })).toBe(false);
  });
  it("accepts a normal conversation without a PDF", () => {
    const context = guideContext([{ id: "hello", role: "user", parts: [{ type: "text", text: "I had a difficult day" }] }]);
    expect(context.at(-1)).toEqual({ role: "user", content: "I had a difficult day" });
  });
  it("preserves previous conversation turns", () => {
    const context = guideContext([{ id: "1", role: "user", parts: [{ type: "text", text: "My name is Ariyan" }] }, { id: "2", role: "assistant", parts: [{ type: "text", text: "Hello Ariyan" }] }, { id: "3", role: "user", parts: [{ type: "text", text: "What is my name?" }] }]);
    expect(context.slice(1).map((m) => m.content)).toEqual(["My name is Ariyan", "Hello Ariyan", "What is my name?"]);
  });
  it("keeps extracted text inside the provider context without exceeding its budget", () => {
    const context = guideContext([{ id: "1", role: "user", parts: [{ type: "text", text: "Explain this" }, { type: "data-attachment", data: { name: "lesson.pdf", text: "photosynthesis ".repeat(2000) } }] }]);
    expect(context.at(-1)?.content).toContain("photosynthesis");
    expect(context.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(16000);
  });
  it("roundtrips saved account message parts", () => {
    const parts = [{ type: "text", text: "Hello" }, { type: "file", filename: "a.pdf", mediaType: "application/pdf", url: "owner/a.pdf" }];
    expect(guidePartsSchema.parse(JSON.parse(JSON.stringify(parts)))).toEqual(parts);
  });
});

describe("key-free streaming", () => {
  it("adapts native streaming events into answer text", async () => {
    const body = 'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\ndata: {"choices":[{"delta":{"content":" Ariyan"}}]}\n\ndata: [DONE]\n\n';
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body));
    try {
      const chunks: string[] = [];
      expect(await streamGuide([], new AbortController().signal, (text) => chunks.push(text))).toBe("Hello Ariyan");
      expect(chunks).toEqual(["Hello", "Hello Ariyan"]);
      const init = fetchMock.mock.calls[0]?.[1];
      expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    } finally { fetchMock.mockRestore(); }
  });
  it("does not automatically resend rate-limited requests", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("Limit", { status: 402, headers: { "Retry-After": "45" } }));
    try {
      await expect(streamGuide([], new AbortController().signal, () => {})).rejects.toThrow("45 seconds");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally { fetchMock.mockRestore(); }
  });
});