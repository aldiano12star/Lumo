import { z } from "zod";

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi").max(40),
    kkmDefault: z.number().min(0).max(100),
    expenseLimitPct: z.number().int().min(10).max(95),
    savingsTargetPct: z.number().int().min(5).max(90),
    telegramChatId: z.string().trim().max(40).optional().nullable(),
    telegramEnabled: z.boolean(),
    pushEnabled: z.boolean(),
    themePreference: z.enum(["light", "dark", "system"]),
  })
  .refine((data) => data.expenseLimitPct + data.savingsTargetPct === 100, {
    path: ["savingsTargetPct"],
    message: "Jumlah batas jajan dan target tabungan harus tepat 100%",
  });

export const updateScheduleSlotSchema = z.object({
  slotType: z.enum([
    "MORNING_BRIEFING",
    "AFTERNOON_CHECKIN",
    "EVENING_HABIT",
    "WEEKLY_WRAP",
  ]),
  timeWib: z.string().regex(TIME_HH_MM_REGEX, "Format jam harus HH:mm"),
  dayOfWeek: z.number().int().min(1).max(7).optional().nullable(),
  isEnabled: z.boolean(),
});

export const upsertNewsTopicSchema = z.object({
  id: z.string().cuid().optional(),
  name: z.string().trim().min(1, "Nama topik wajib diisi").max(60),
  keywords: z.string().trim().min(2, "Kata kunci minimal 2 karakter").max(200),
  isActive: z.boolean().default(true),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url("Endpoint push tidak valid"),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateScheduleSlotInput = z.infer<typeof updateScheduleSlotSchema>;
export type UpsertNewsTopicInput = z.infer<typeof upsertNewsTopicSchema>;
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
