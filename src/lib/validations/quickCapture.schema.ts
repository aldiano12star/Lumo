import { z } from "zod";

export const rawInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Ketik minimal 2 karakter")
    .max(1000, "Teks maksimal 1000 karakter"),
});

export const quickCaptureTransactionSchema = z
  .object({
    type: z.enum(["EXPENSE", "INCOME", "TRANSFER"]),
    amount: z.number().int().positive().max(100_000_000),
    category: z.string().trim().min(1).max(40),
    note: z.string().trim().max(140).optional().nullable(),
    fromWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional().nullable(),
    toWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.type === "EXPENSE" &&
      data.fromWalletType !== "CASH" &&
      data.fromWalletType !== "EWALLET"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fromWalletType"],
        message: "Pengeluaran harus dari CASH atau EWALLET",
      });
    }
    if (
      data.type === "INCOME" &&
      data.toWalletType !== "CASH" &&
      data.toWalletType !== "EWALLET"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toWalletType"],
        message: "Pemasukan harus masuk ke CASH atau EWALLET",
      });
    }
    if (
      data.type === "TRANSFER" &&
      (!data.fromWalletType ||
        !data.toWalletType ||
        data.fromWalletType === data.toWalletType)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toWalletType"],
        message: "Transfer butuh dua kantong berbeda",
      });
    }
  });

export const quickCaptureTaskSchema = z.object({
  title: z.string().trim().min(1).max(140),
  subjectId: z.string().cuid().optional().nullable(),
  taskType: z.enum([
    "PR_BIASA",
    "TUGAS_SENDIRI",
    "TUGAS_KELOMPOK",
    "ULANGAN_UJIAN",
  ]),
  dueDate: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(500).optional().nullable(),
  escalateH3: z.boolean().default(false),
});

export const quickCaptureCompleteTaskSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1).max(140).optional().nullable(),
});

export const quickCaptureHabitUpdateSchema = z.object({
  habitId: z.string().cuid(),
  incrementBy: z.number().int().min(1).max(50).optional(),
  markComplete: z.boolean().optional(),
});

export const quickCaptureCommitSchema = z.object({
  transactions: z.array(quickCaptureTransactionSchema).default([]),
  tasks: z.array(quickCaptureTaskSchema).default([]),
  completeTasks: z.array(quickCaptureCompleteTaskSchema).default([]),
  habitUpdates: z.array(quickCaptureHabitUpdateSchema).default([]),
});

export const quickCaptureUndoSchema = z.object({
  createdTransactionIds: z.array(z.string().cuid()).default([]),
  createdTaskIds: z.array(z.string().cuid()).default([]),
  completedTasks: z
    .array(
      z.object({
        taskId: z.string().cuid(),
        prevCompletedAt: z.string().datetime().nullable(),
        xpAwarded: z.number().int().min(0).max(100),
      })
    )
    .default([]),
  habitLogs: z
    .array(
      z.object({
        habitLogId: z.string().cuid(),
        wasCreated: z.boolean(),
        prevCount: z.number().int().min(0),
        prevCompleted: z.boolean(),
        prevXpAwarded: z.number().int().min(0),
      })
    )
    .default([]),
  totalXpEarned: z.number().int().min(0).max(1000).default(0),
});

export const briefingNewsItemSchema = z.object({
  title: z.string().trim().min(1).max(180),
  category: z.string().trim().min(1).max(60),
  readTimeMinutes: z.number().int().min(1).max(15).default(2),
  summary: z.string().trim().min(1).max(600),
  lumoTake: z.string().trim().min(1).max(300),
  sourceUrl: z.string().url().optional().nullable(),
});

export const briefingPayloadSchema = z.object({
  lumoSummary: z.string().trim().min(1).max(500),
  taskHighlight: z.string().trim().min(1).max(400),
  items: z.array(briefingNewsItemSchema).min(1).max(8),
});

export const weeklyReportPayloadSchema = z.object({
  narrativeReview: z.string().trim().min(1).max(1500),
  actionableAdvice: z.string().trim().min(1).max(700),
});

export type QuickCaptureCommitPayload = z.infer<
  typeof quickCaptureCommitSchema
>;
export type QuickCaptureUndoPayload = z.infer<typeof quickCaptureUndoSchema>;
export type BriefingPayload = z.infer<typeof briefingPayloadSchema>;
export type WeeklyReportPayload = z.infer<typeof weeklyReportPayloadSchema>;
