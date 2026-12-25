import { GoogleGenAI } from "@google/genai";
import { ZodError } from "zod";
import { extractJsonText } from "@/lib/json-extract";
import {
  briefingPayloadSchema,
  quickCaptureCommitSchema,
  weeklyReportPayloadSchema,
  type BriefingPayload,
  type QuickCaptureCommitPayload,
  type WeeklyReportPayload,
} from "@/lib/validations/quickCapture.schema";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export class GeminiUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiUserError";
  }
}

function extractErrorMeta(error: unknown): {
  status?: number;
  code?: string;
  errorName: string;
  rawText: string;
} {
  const err = error as {
    name?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    cause?: { code?: unknown; message?: unknown };
  } | null;

  const errorName =
    typeof err?.name === "string" ? err.name : "UnknownGeminiError";
  const status =
    typeof err?.status === "number"
      ? err.status
      : typeof err?.statusCode === "number"
      ? err.statusCode
      : undefined;
  const code =
    typeof err?.code === "string"
      ? err.code
      : typeof err?.cause?.code === "string"
      ? err.cause.code
      : undefined;
  const rawText = [
    typeof err?.message === "string" ? err.message : "",
    typeof err?.cause?.message === "string" ? err.cause.message : "",
    code ?? "",
  ]
    .join(" ")
    .toUpperCase();

  return { status, code, errorName, rawText };
}

export function mapGeminiErrorToMessage(error: unknown): string {
  if (error instanceof GeminiUserError) {
    return error.message;
  }

  if (error instanceof SyntaxError || error instanceof ZodError) {
    return "AI belum berhasil memilah catatanmu. Coba ulangi dengan kalimat lebih singkat.";
  }

  const { status, errorName, rawText } = extractErrorMeta(error);

  if (status === 404 || rawText.includes("NOT_FOUND") || rawText.includes("404")) {
    return "Layanan model AI sedang tidak tersedia. Coba lagi nanti atau periksa pengaturan model.";
  }

  if (
    status === 429 ||
    rawText.includes("RESOURCE_EXHAUSTED") ||
    rawText.includes("QUOTA") ||
    rawText.includes("429")
  ) {
    return "Kuota AI sementara sedang penuh. Tunggu sebentar lalu coba lagi.";
  }

  if (
    status === 401 ||
    status === 403 ||
    rawText.includes("UNAUTHENTICATED") ||
    rawText.includes("PERMISSION_DENIED") ||
    rawText.includes("API_KEY_INVALID") ||
    rawText.includes("API KEY")
  ) {
    return "Kunci API AI belum aktif atau tidak valid.";
  }

  if (
    status === 400 ||
    rawText.includes("INVALID_ARGUMENT") ||
    rawText.includes("BAD REQUEST")
  ) {
    return "Permintaan ke AI tidak dapat diproses. Coba persingkat atau ubah kalimatnya.";
  }

  if (
    errorName === "AbortError" ||
    rawText.includes("FETCH FAILED") ||
    rawText.includes("TIMEOUT") ||
    rawText.includes("ETIMEDOUT") ||
    rawText.includes("ECONNRESET") ||
    rawText.includes("ENOTFOUND") ||
    rawText.includes("EAI_AGAIN")
  ) {
    return "Koneksi ke layanan AI bermasalah. Periksa internet lalu coba lagi.";
  }

  return "Terjadi kendala saat memproses permintaan AI. Silakan coba lagi.";
}

export function logGeminiError(
  operation: string,
  model: string,
  error: unknown
): void {
  const { status, code, errorName } = extractErrorMeta(error);
  console.error("[gemini]", {
    operation,
    model,
    status,
    code,
    errorName,
  });
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiUserError("Kunci API AI belum aktif atau tidak valid.");
  }
  return new GoogleGenAI({ apiKey });
}

function readInteractionText(interaction: {
  output_text?: string;
  outputs?: Array<{ type?: string; text?: string }>;
}): string {
  if (typeof interaction.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text;
  }

  if (Array.isArray(interaction.outputs)) {
    const lastText = [...interaction.outputs]
      .reverse()
      .find((part) => typeof part?.text === "string" && part.text.trim());
    if (lastText?.text) {
      return lastText.text;
    }
  }

  throw new GeminiUserError(
    "AI belum berhasil memilah catatanmu. Coba ulangi dengan kalimat lebih singkat."
  );
}

const QUICK_CAPTURE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    transactions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["EXPENSE", "INCOME", "TRANSFER"] },
          amount: { type: "integer" },
          category: { type: "string" },
          note: { type: ["string", "null"] },
          fromWalletType: {
            type: ["string", "null"],
            enum: ["CASH", "EWALLET", "SAVINGS", null],
          },
          toWalletType: {
            type: ["string", "null"],
            enum: ["CASH", "EWALLET", "SAVINGS", null],
          },
        },
        required: ["type", "amount", "category"],
      },
    },
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          subjectId: { type: ["string", "null"] },
          taskType: {
            type: "string",
            enum: [
              "PR_BIASA",
              "TUGAS_SENDIRI",
              "TUGAS_KELOMPOK",
              "ULANGAN_UJIAN",
            ],
          },
          dueDate: { type: "string" },
          notes: { type: ["string", "null"] },
          escalateH3: { type: "boolean" },
        },
        required: ["title", "taskType", "dueDate", "escalateH3"],
      },
    },
    completeTasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          taskId: { type: "string" },
          title: { type: ["string", "null"] },
        },
        required: ["taskId"],
      },
    },
    habitUpdates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          habitId: { type: "string" },
          incrementBy: { type: "integer" },
          markComplete: { type: "boolean" },
        },
        required: ["habitId"],
      },
    },
  },
  required: ["transactions", "tasks", "completeTasks", "habitUpdates"],
};

const WEEKLY_REPORT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    narrativeReview: { type: "string" },
    actionableAdvice: { type: "string" },
  },
  required: ["narrativeReview", "actionableAdvice"],
};

export interface QuickCaptureContextSubject {
  id: string;
  name: string;
}

export interface QuickCaptureContextHabit {
  id: string;
  title: string;
  habitType: "BOOLEAN" | "COUNTER";
  unitLabel: string | null;
}

export interface QuickCaptureContextTask {
  id: string;
  title: string;
  subject: string | null;
}

export async function parseNaturalQuickCapture(params: {
  rawText: string;
  wibDateIso: string;
  wibDayName: string;
  subjects: QuickCaptureContextSubject[];
  activeTasks: QuickCaptureContextTask[];
  habits: QuickCaptureContextHabit[];
}): Promise<QuickCaptureCommitPayload> {
  const { rawText, wibDateIso, wibDayName, subjects, activeTasks, habits } =
    params;
  const model = getGeminiModel();

  try {
    const ai = getGeminiClient();

    const systemInstruction = [
      "Kamu adalah asisten parser JSON untuk aplikasi Lumo milik Fauzan (pelajar SMA kelas 11 di Indonesia, zona waktu WIB +07:00).",
      "Tugasmu memecah kalimat natural/transkrip suara pengguna menjadi JSON terstruktur dengan 4 array: transactions, tasks, completeTasks, habitUpdates.",
      "Aturan ketat:",
      "1. transactions: array objek { type: 'EXPENSE'|'INCOME'|'TRANSFER', amount: integer Rupiah (contoh: '5rb'->5000, 'lima ribu'->5000, '15k'->15000, '20 ribu'->20000), category: salah satu dari ['Makanan/Jajan','Transport','Sekolah','Hiburan','Uang Saku','Tabungan','Lainnya'], note: ringkasan singkat atau null, fromWalletType: 'CASH'|'EWALLET'|'SAVINGS'|null, toWalletType: 'CASH'|'EWALLET'|'SAVINGS'|null }. Default kantong EXPENSE/INCOME adalah 'CASH' bila tidak disebut; kata 'qris/gopay/ovo/dana/shopeepay/ewallet' -> 'EWALLET'; 'tabungan/nabung' pada TRANSFER -> toWalletType 'SAVINGS'.",
      "2. tasks (BUAT tugas BARU): array objek { title, subjectId (HARUS persis salah satu id dari daftar subjects, atau null), taskType: 'PR_BIASA'|'TUGAS_SENDIRI'|'TUGAS_KELOMPOK'|'ULANGAN_UJIAN', dueDate: ISO-8601 datetime dengan offset +07:00 (contoh: 2026-12-17T07:00:00+07:00), notes: string|null, escalateH3: boolean (true otomatis jika ULANGAN_UJIAN atau TUGAS_KELOMPOK) }. JANGAN masukkan tugas yang dikatakan SUDAH selesai ke sini.",
      "3. completeTasks (TANDAI tugas aktif SELESAI): array objek { taskId (HARUS persis salah satu id dari daftar activeTasks di bawah), title }. Isi HANYA jika kalimat pengguna jelas menyebut tugas yang ada di activeTasks sudah selesai/beres/kelar. Jangan mengarang taskId.",
      "4. habitUpdates (centang/tambah progress habit hari ini): array objek { habitId (HARUS persis salah satu id dari daftar habits di bawah), incrementBy (integer >= 1 jika habit COUNTER), markComplete (boolean true jika habit BOOLEAN) }. Jangan mengarang habitId yang tidak ada di daftar.",
      "5. Jika suatu kategori tidak muncul di kalimat pengguna, kembalikan array kosong [].",
    ].join("\n");

    const input = JSON.stringify({
      currentWibDateTime: wibDateIso,
      currentWibDay: wibDayName,
      subjects,
      activeTasks: activeTasks.slice(0, 30),
      habits,
      userInput: rawText,
    });

    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: systemInstruction,
      input,
      generation_config: {
        thinking_level: "minimal",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: QUICK_CAPTURE_JSON_SCHEMA,
      },
    });

    const rawJson = extractJsonText(readInteractionText(interaction));
    const parsedJson = JSON.parse(rawJson);
    const validated = quickCaptureCommitSchema.parse(parsedJson);

    const validSubjectIds = new Set(subjects.map((s) => s.id));
    const validHabitIds = new Set(habits.map((h) => h.id));
    const activeTaskMap = new Map(activeTasks.map((t) => [t.id, t]));
    const seenCompleteTaskIds = new Set<string>();

    const completeTasks = validated.completeTasks
      .filter((item) => {
        if (!activeTaskMap.has(item.taskId)) return false;
        if (seenCompleteTaskIds.has(item.taskId)) return false;
        seenCompleteTaskIds.add(item.taskId);
        return true;
      })
      .map((item) => ({
        taskId: item.taskId,
        title: activeTaskMap.get(item.taskId)?.title ?? item.title ?? null,
      }));

    return {
      transactions: validated.transactions,
      tasks: validated.tasks.map((task) => ({
        ...task,
        subjectId:
          task.subjectId && validSubjectIds.has(task.subjectId)
            ? task.subjectId
            : null,
        escalateH3:
          task.taskType === "ULANGAN_UJIAN" || task.taskType === "TUGAS_KELOMPOK"
            ? true
            : task.escalateH3,
      })),
      completeTasks,
      habitUpdates: validated.habitUpdates.filter((h) =>
        validHabitIds.has(h.habitId)
      ),
    };
  } catch (error) {
    logGeminiError("parseNaturalQuickCapture", model, error);
    throw new GeminiUserError(mapGeminiErrorToMessage(error));
  }
}

export async function generateDailyBriefingContent(params: {
  topics: Array<{ name: string; keywords: string }>;
  urgentTasks: Array<{ title: string; dueDateLabel: string }>;
  wibDateLabel: string;
}): Promise<BriefingPayload> {
  const { topics, urgentTasks, wibDateLabel } = params;
  const model = getGeminiModel();

  try {
    const ai = getGeminiClient();

    const systemInstruction = [
      "Kamu adalah Lumo, AI companion hangat untuk Fauzan (pelajar SMA kelas 11 di Indonesia).",
      "Gunakan Google Search untuk mencari berita terbaru hari ini sesuai topik pilihan pengguna.",
      "Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON) dengan struktur persis:",
      "{",
      '  "lumoSummary": "Sapaan pagi hangat 1-2 kalimat yang merangkum kabar hari ini.",',
      '  "taskHighlight": "Sorotan singkat 1 kalimat soal tugas terdekat hari ini atau kalimat santai jika kosong.",',
      '  "items": [',
      "    {",
      '      "title": "Judul berita padat",',
      '      "category": "Nama topik",',
      '      "readTimeMinutes": 2,',
      '      "summary": "Ringkasan 2-3 kalimat padat dan jelas dalam Bahasa Indonesia.",',
      '      "lumoTake": "1 kalimat komentar akrab Lumo menghubungkan berita dengan belajar/produktivitas.",',
      '      "sourceUrl": "https://... (atau null)"',
      "    }",
      "  ]",
      "}",
      "Buat 3 sampai 5 item berita aktual.",
    ].join("\n");

    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: systemInstruction,
      input: JSON.stringify({
        date: wibDateLabel,
        topics,
        urgentTasks,
      }),
      tools: [{ type: "google_search" }],
    });

    const rawJson = extractJsonText(readInteractionText(interaction));
    const parsedJson = JSON.parse(rawJson);
    return briefingPayloadSchema.parse(parsedJson);
  } catch (error) {
    logGeminiError("generateDailyBriefingContent", model, error);
    throw new GeminiUserError(mapGeminiErrorToMessage(error));
  }
}

export interface WeeklyMetricsSnapshot {
  weekKey: string;
  dateRangeLabel: string;
  tasksCompleted: number;
  tasksPending: number;
  habitConsistencyPct: number;
  expenseUsedPct: number;
  totalExpenseRupiah: number;
  savingsAddedRupiah: number;
  recentGrades: Array<{ subject: string; score: number; category: string }>;
  focusMinutesTotal: number;
}

export async function generateWeeklyWrapContent(params: {
  metricsSnapshot: WeeklyMetricsSnapshot;
}): Promise<WeeklyReportPayload> {
  const { metricsSnapshot } = params;
  const model = getGeminiModel();

  try {
    const ai = getGeminiClient();

    const systemInstruction = [
      "Kamu adalah Lumo — teman akrab yang jujur sekaligus pembimbing yang hangat bagi Fauzan (kelas 11 SMA).",
      "Berdasarkan metrik 7 hari terakhir, buat evaluasi mingguan yang jujur apa adanya:",
      "- Jangan memberi pujian palsu jika banyak tugas terlewat, habit bolong, atau pengeluaran lewat batas.",
      "- Jangan pula menghakimi atau menggurui dengan nada kasar.",
      "- Campurkan apresiasi kelebihan minggu ini DAN catatan jujur atas kekurangannya dalam 1-2 paragraf hangat.",
      "Kembalikan JSON valid dengan struktur:",
      '{ "narrativeReview": "...", "actionableAdvice": "1-2 langkah konkret praktis untuk minggu depan." }',
    ].join("\n");

    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: systemInstruction,
      input: JSON.stringify(metricsSnapshot),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: WEEKLY_REPORT_JSON_SCHEMA,
      },
    });

    const rawJson = extractJsonText(readInteractionText(interaction));
    const parsedJson = JSON.parse(rawJson);
    return weeklyReportPayloadSchema.parse(parsedJson);
  } catch (error) {
    logGeminiError("generateWeeklyWrapContent", model, error);
    throw new GeminiUserError(mapGeminiErrorToMessage(error));
  }
}
