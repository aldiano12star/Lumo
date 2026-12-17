import { z } from "zod";

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const upsertTaskSchema = z.object({
  id: z.string().cuid().optional(),
  title: z.string().trim().min(1, "Judul tugas wajib diisi").max(140),
  notes: z.string().trim().max(1000).optional().nullable(),
  taskType: z.enum([
    "PR_BIASA",
    "TUGAS_SENDIRI",
    "TUGAS_KELOMPOK",
    "ULANGAN_UJIAN",
  ]),
  dueDate: z.coerce.date(),
  subjectId: z.string().cuid().optional().nullable(),
  isPinned: z.boolean().default(false),
  escalateH3: z.boolean().default(false),
});

export const upsertSubjectSchema = z.object({
  id: z.string().cuid().optional(),
  name: z.string().trim().min(1, "Nama mapel wajib diisi").max(50),
  colorTag: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Format warna harus hex #RRGGBB")
    .default("#D86A4C"),
  targetGrade: z.number().min(0).max(100).optional().nullable(),
});

export const upsertScheduleSchema = z
  .object({
    id: z.string().cuid().optional(),
    dayOfWeek: z.number().int().min(1).max(7),
    startTime: z.string().regex(TIME_HH_MM_REGEX, "Format jam harus HH:mm"),
    endTime: z.string().regex(TIME_HH_MM_REGEX, "Format jam harus HH:mm"),
    title: z.string().trim().min(1, "Nama kegiatan wajib diisi").max(80),
    activityType: z.enum(["LESSON", "EXTRACURRICULAR", "TUTORING", "OTHER"]),
    location: z.string().trim().max(60).optional().nullable(),
    subjectId: z.string().cuid().optional().nullable(),
  })
  .refine((data) => data.endTime > data.startTime, {
    path: ["endTime"],
    message: "Jam selesai harus lebih lambat dari jam mulai",
  });

export const upsertGradeSchema = z.object({
  id: z.string().cuid().optional(),
  subjectId: z.string().cuid("Pilih mata pelajaran"),
  category: z.enum(["LATIHAN", "UH", "UTS", "UAS"]),
  score: z
    .number()
    .min(0, "Nilai minimal 0")
    .max(100, "Nilai maksimal 100"),
  title: z.string().trim().max(100).optional().nullable(),
  recordedAt: z.coerce.date().optional(),
});

export type UpsertTaskInput = z.infer<typeof upsertTaskSchema>;
export type UpsertSubjectInput = z.infer<typeof upsertSubjectSchema>;
export type UpsertScheduleInput = z.infer<typeof upsertScheduleSchema>;
export type UpsertGradeInput = z.infer<typeof upsertGradeSchema>;
