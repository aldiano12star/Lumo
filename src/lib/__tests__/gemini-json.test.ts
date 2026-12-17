import { describe, expect, it } from "vitest";
import { extractJsonText } from "@/lib/json-extract";
import { quickCaptureCommitSchema } from "@/lib/validations/quickCapture.schema";

describe("extractJsonText", () => {
  it("strips markdown json fences cleanly", () => {
    const raw = 'Berikut hasilnya:\n```json\n{"lumoSummary":"Pagi!"}\n```';
    expect(extractJsonText(raw)).toBe('{"lumoSummary":"Pagi!"}');
  });

  it("extracts bare JSON object surrounded by prose", () => {
    const raw = 'Oke ini JSON-nya: {"transactions":[],"tasks":[],"habitUpdates":[]} selesai.';
    const parsed = quickCaptureCommitSchema.parse(JSON.parse(extractJsonText(raw)));
    expect(parsed.transactions).toEqual([]);
  });
});
