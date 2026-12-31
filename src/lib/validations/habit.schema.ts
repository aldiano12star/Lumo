import { z } from "zod";

export const upsertHabitSchema = z.object({
  id: z.string().cuid().optional(),
  title: z.string().trim().min(1, "Judul habit wajib diisi").max(80),
  description: z.string().trim().max(200).optional().nullable(),
  habitType: z.enum(["BOOLEAN", "COUNTER"]),
  targetCount: z.number().int().min(1).max(100).default(1),
  unitLabel: z.string().trim().max(20).optional().nullable(),
  timeOfDay: z.enum(["ANYTIME", "MORNING", "EVENING"]).default("ANYTIME"),
  allowQuestModifier: z.boolean().default(true),
});

export const stepHabitSchema = z.object({
  habitId: z.string().cuid("ID habit tidak valid"),
  dateKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  action: z.enum(["TOGGLE", "INCREMENT", "DECREMENT"]),
});

export const completeFocusSchema = z.object({
  durationMinutes: z.number().int().min(5).max(180),
  completedMinutes: z.number().int().min(1).max(180),
  taskId: z.string().cuid().optional().nullable(),
  habitId: z.string().cuid().optional().nullable(),
  startedAt: z.string().datetime(),
});

export const dailyQuestActionSchema = z.object({
  dateKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
  selectedHabitId: z.string().cuid().optional().nullable(),
});

export type UpsertHabitInput = z.infer<typeof upsertHabitSchema>;
export type StepHabitInput = z.infer<typeof stepHabitSchema>;
export type CompleteFocusInput = z.infer<typeof completeFocusSchema>;
export type DailyQuestActionInput = z.infer<typeof dailyQuestActionSchema>;
