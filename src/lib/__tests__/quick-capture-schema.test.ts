import { describe, expect, it } from "vitest";
import { mapGeminiErrorToMessage } from "@/lib/gemini";
import {
  quickCaptureCommitSchema,
  quickCaptureCompleteTaskSchema,
  quickCaptureUndoSchema,
} from "@/lib/validations/quickCapture.schema";

const SAMPLE_CUID = "cm9abc123def456ghi789jkl0";

describe("quickCaptureCompleteTaskSchema", () => {
  it("accepts valid cuid with optional title", () => {
    expect(
      quickCaptureCompleteTaskSchema.safeParse({
        taskId: SAMPLE_CUID,
        title: "PR Kimia",
      }).success
    ).toBe(true);
  });

  it("rejects empty or invalid taskId", () => {
    expect(
      quickCaptureCompleteTaskSchema.safeParse({ taskId: "" }).success
    ).toBe(false);
    expect(
      quickCaptureCompleteTaskSchema.safeParse({ taskId: "not-a-cuid" }).success
    ).toBe(false);
  });
});

describe("quickCaptureCommitSchema", () => {
  it("accepts valid combined payload (expense, new task, complete task, habit)", () => {
    const res = quickCaptureCommitSchema.safeParse({
      transactions: [
        {
          type: "EXPENSE",
          amount: 5000,
          category: "Makanan/Jajan",
          note: "Es teh",
          fromWalletType: "CASH",
          toWalletType: null,
        },
      ],
      tasks: [
        {
          title: "PR Matematika",
          subjectId: SAMPLE_CUID,
          taskType: "PR_BIASA",
          dueDate: "2026-12-26T07:00:00+07:00",
          notes: null,
          escalateH3: false,
        },
      ],
      completeTasks: [{ taskId: SAMPLE_CUID, title: "PR Kimia hal 52" }],
      habitUpdates: [{ habitId: SAMPLE_CUID, markComplete: true }],
    });

    expect(res.success).toBe(true);
  });

  it("rejects zero/negative transaction amount and empty task title", () => {
    expect(
      quickCaptureCommitSchema.safeParse({
        transactions: [
          {
            type: "EXPENSE",
            amount: 0,
            category: "Makanan/Jajan",
            fromWalletType: "CASH",
          },
        ],
      }).success
    ).toBe(false);

    expect(
      quickCaptureCommitSchema.safeParse({
        transactions: [
          {
            type: "EXPENSE",
            amount: -1000,
            category: "Makanan/Jajan",
            fromWalletType: "CASH",
          },
        ],
      }).success
    ).toBe(false);

    expect(
      quickCaptureCommitSchema.safeParse({
        tasks: [
          {
            title: "   ",
            taskType: "PR_BIASA",
            dueDate: "2026-12-26T07:00:00+07:00",
          },
        ],
      }).success
    ).toBe(false);
  });
});

describe("quickCaptureUndoSchema", () => {
  it("accepts valid undo payload", () => {
    const res = quickCaptureUndoSchema.safeParse({
      createdTransactionIds: [SAMPLE_CUID],
      createdTaskIds: [SAMPLE_CUID],
      completedTasks: [
        {
          taskId: SAMPLE_CUID,
          prevCompletedAt: null,
          xpAwarded: 15,
        },
      ],
      habitLogs: [
        {
          habitLogId: SAMPLE_CUID,
          wasCreated: true,
          prevCount: 0,
          prevCompleted: false,
          prevXpAwarded: 0,
        },
      ],
      totalXpEarned: 25,
    });
    expect(res.success).toBe(true);
  });

  it("rejects malformed undo payload", () => {
    expect(
      quickCaptureUndoSchema.safeParse({
        createdTransactionIds: ["bad-id"],
      }).success
    ).toBe(false);

    expect(
      quickCaptureUndoSchema.safeParse({
        completedTasks: [
          {
            taskId: SAMPLE_CUID,
            prevCompletedAt: null,
            xpAwarded: -5,
          },
        ],
      }).success
    ).toBe(false);
  });
});

describe("mapGeminiErrorToMessage", () => {
  it("maps HTTP/API error codes to friendly Indonesian messages without leaking raw JSON", () => {
    expect(mapGeminiErrorToMessage({ status: 404, message: '{"error":"NOT_FOUND"}' })).toContain(
      "tidak tersedia"
    );
    expect(mapGeminiErrorToMessage({ status: 429, message: "RESOURCE_EXHAUSTED" })).toContain(
      "Kuota AI"
    );
    expect(mapGeminiErrorToMessage({ status: 401, message: "UNAUTHENTICATED" })).toContain(
      "Kunci API AI"
    );
    expect(mapGeminiErrorToMessage({ status: 403, message: "PERMISSION_DENIED" })).toContain(
      "Kunci API AI"
    );
    expect(mapGeminiErrorToMessage({ status: 400, message: "INVALID_ARGUMENT" })).toContain(
      "tidak dapat diproses"
    );
    expect(mapGeminiErrorToMessage({ message: "fetch failed ETIMEDOUT" })).toContain(
      "Koneksi"
    );
    expect(mapGeminiErrorToMessage(new Error('{"secret":"leak"}'))).not.toContain(
      "leak"
    );
  });
});
