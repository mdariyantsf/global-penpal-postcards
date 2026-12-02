import { describe, expect, it } from "vitest";
import { studySchema, validStudyFile } from "@/lib/study";

describe("Study PDF input", () => {
  it("accepts PDF files but rejects images and renamed non-PDF input", () => {
    expect(validStudyFile({ name: "book.pdf", type: "application/pdf", size: 100 })).toBe(true);
    expect(validStudyFile({ name: "book.png", type: "image/png", size: 100 })).toBe(false);
    expect(studySchema.safeParse({ question: "Explain this", language: "English", mode: "lesson", history: [], pdf: { name: "book.pdf", data: "bm90IGEgcGRm" } }).success).toBe(false);
  });
  it("allows 25 MB and rejects any larger PDF", () => {
    expect(validStudyFile({ name: "book.pdf", type: "application/pdf", size: 25 * 1024 * 1024 })).toBe(true);
    expect(validStudyFile({ name: "book.pdf", type: "application/pdf", size: 25 * 1024 * 1024 + 1 })).toBe(false);
  });
});