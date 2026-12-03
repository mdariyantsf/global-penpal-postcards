import { describe, expect, it } from "vitest";
import { answer, buildStudy, keywords, quiz } from "@/lib/smart-study";

const text = ["Photosynthesis is how plants make food using sunlight. Plants absorb water through roots. Chlorophyll in leaves captures sunlight for photosynthesis. Oxygen is released by plants during photosynthesis. Carbon dioxide enters leaves through tiny pores. Glucose made in leaves gives plants energy. Water and carbon dioxide become glucose and oxygen."];

describe("smart study engine", () => {
  it("finds repeated key terms", () => {
    expect(keywords(text).map((k) => k.word)).toContain("photosynthesis");
  });
  it("answers from matching sentences only", () => {
    expect(answer(text, "What do roots absorb?")[0]?.text).toContain("roots");
    expect(answer(text, "volcano eruption")).toEqual([]);
  });
  it("builds quiz questions whose answer is among the options", () => {
    const q = quiz(text, 3);
    expect(q.length).toBeGreaterThan(0);
    for (const item of q) { expect(item.options).toContain(item.answer); expect(item.question).toContain("_____"); }
  });
  it("explains when a PDF has no text", () => {
    expect(buildStudy("notes", [""])).toMatch(/No readable text/);
  });
});

import { smallTalk, topicOf } from "@/lib/general-answer";
describe("general questions without a PDF", () => {
  it("pulls the topic out of a question", () => {
    expect(topicOf("What is photosynthesis?")).toBe("photosynthesis");
    expect(topicOf("Who was Isaac Newton?")).toBe("Isaac Newton");
  });
  it("replies to greetings without a lookup", () => {
    expect(smallTalk("hello")).toBeTruthy();
    expect(smallTalk("What is gravity?")).toBeUndefined();
  });
});
