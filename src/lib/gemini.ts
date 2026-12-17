import { GoogleGenAI } from "@google/genai";
import { extractJsonText } from "@/lib/json-extract";
import {
  briefingPayloadSchema,
  quickCaptureCommitSchema,
  weeklyReportPayloadSchema,
  type BriefingPayload,
  type QuickCaptureCommitPayload,
  type WeeklyReportPayload,
} from "@/lib/validations/quickCapture.schema";

const GEMINI_MODEL = "gemini-2.5-flash";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY belum diatur di environment. Tambahkan di .env.local untuk memakai fitur AI."
    );
  }
  return new GoogleGenAI({ apiKey });
}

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

export async function parseNaturalQuickCapture(params: {
  rawText: string;
  wibDateIso: string;
  wibDayName: string;
  subjects: QuickCaptureContextSubject[];
  habits: QuickCaptureContextHabit[];
}): Promise<QuickCaptureCommitPayload> {
  const { rawText, wibDateIso, wibDayName, subjects, habits } = params;
  const ai = getGeminiClient();

  const systemInstruction = [
    "Kamu adalah asisten parser JSON untuk aplikasi Lumo milik Fauzan (pelajar SMA kelas 11 di Indonesia, zona waktu WIB +07:00).",
    "Tugasmu memecah kalimat natural pengguna menjadi JSON terstruktur dengan 3 array: transactions, tasks, habitUpdates.",
    "Aturan ketat:",
    "1. transactions: array objek { type: 'EXPENSE'|'INCOME'|'TRANSFER', amount: integer Rupiah (contoh: 5rb -> 5000, 15k -> 15000), category: salah satu dari ['Makanan/Jajan','Transport','Sekolah','Hiburan','Uang Saku','Tabungan','Lainnya'], note: ringkasan singkat atau null, fromWalletType: 'CASH'|'EWALLET'|'SAVINGS'|null, toWalletType: 'CASH'|'EWALLET'|'SAVINGS'|null }. Default kantong EXPENSE/INCOME adalah 'CASH' bila tidak disebut; kata 'qris/gopay/ovo/dana/shopeepay/ewallet' -> 'EWALLET'; 'tabungan/nabung' pada TRANSFER -> toWalletType 'SAVINGS'.",
    "2. tasks: array objek { title, subjectId (HARUS persis salah satu id dari daftar subjects di bawah, atau null jika tidak cocok), taskType: 'PR_BIASA'|'TUGAS_SENDIRI'|'TUGAS_KELOMPOK'|'ULANGAN_UJIAN', dueDate: ISO-8601 datetime dengan offset +07:00 (contoh: 2026-12-17T07:00:00+07:00), notes: string|null, escalateH3: boolean (true otomatis jika ULANGAN_UJIAN atau TUGAS_KELOMPOK) }.",
    "3. habitUpdates: array objek { habitId (HARUS persis salah satu id dari daftar habits di bawah), incrementBy (integer >= 1 jika habit COUNTER), markComplete (boolean true jika habit BOOLEAN) }. Jangan mengarang habitId yang tidak ada di daftar.",
    "4. Jika suatu kategori tidak muncul di kalimat pengguna, kembalikan array kosong [].",
  ].join("\n");

  const prompt = JSON.stringify({
    currentWibDateTime: wibDateIso,
    currentWibDay: wibDayName,
    subjects,
    habits,
    userInput: rawText,
  });

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
    },
  });

  const rawJson = extractJsonText(response.text ?? "{}");
  const parsedJson = JSON.parse(rawJson);
  const validated = quickCaptureCommitSchema.parse(parsedJson);

  const validSubjectIds = new Set(subjects.map((s) => s.id));
  const validHabitIds = new Set(habits.map((h) => h.id));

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
    habitUpdates: validated.habitUpdates.filter((h) =>
      validHabitIds.has(h.habitId)
    ),
  };
}

export async function generateDailyBriefingContent(params: {
  topics: Array<{ name: string; keywords: string }>;
  urgentTasks: Array<{ title: string; dueDateLabel: string }>;
  wibDateLabel: string;
}): Promise<BriefingPayload> {
  const { topics, urgentTasks, wibDateLabel } = params;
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

  const prompt = JSON.stringify({
    date: wibDateLabel,
    topics,
    urgentTasks,
  });

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      tools: [{ googleSearch: {} }],
    },
  });

  const rawJson = extractJsonText(response.text ?? "{}");
  const parsedJson = JSON.parse(rawJson);
  return briefingPayloadSchema.parse(parsedJson);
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

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: JSON.stringify(metricsSnapshot),
    config: {
      systemInstruction,
      responseMimeType: "application/json",
    },
  });

  const rawJson = extractJsonText(response.text ?? "{}");
  const parsedJson = JSON.parse(rawJson);
  return weeklyReportPayloadSchema.parse(parsedJson);
}
