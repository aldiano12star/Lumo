import { formatRupiah } from "@/lib/date-wib";

export type LumoExpression =
  | "IDLE"
  | "HAPPY"
  | "CHEER"
  | "WINK"
  | "BLUSH"
  | "SLEEPY"
  | "FOCUS"
  | "THINKING"
  | "LISTENING"
  | "BRIEFING"
  | "DIZZY";

export type DialogueCategory =
  | "onboarding"
  | "all_clear"
  | "busy_or_overdue"
  | "budget_tight"
  | "morning"
  | "afternoon"
  | "evening"
  | "night";

export interface DialogueEntry {
  id: string;
  expression: LumoExpression;
  message: string;
}

export interface LumoDialogueInput {
  wibHour: number;
  pendingTaskCount: number;
  completedHabitsToday: number;
  totalHabitsToday: number;
  safeRemainingExpense: number;
  hasFinanceBasis?: boolean;
  isOnboarding?: boolean;
  isBudgetTight?: boolean;
}

/**
 * Pure non-repeating picker. Never repeats lastId when pool has > 1 item.
 */
export function pickNextItem<T extends { id: string }>(
  pool: readonly T[],
  lastId: string | null,
  rng: () => number = Math.random
): T {
  if (pool.length === 0) {
    throw new Error("Dialogue pool must not be empty");
  }
  if (pool.length === 1) {
    return pool[0];
  }

  const candidates = lastId
    ? pool.filter((item) => item.id !== lastId)
    : pool;
  const source = candidates.length > 0 ? candidates : pool;
  const idx = Math.min(source.length - 1, Math.floor(Math.max(0, rng()) * source.length));
  return source[idx];
}

export function getRotatingGreetingHeader(
  wibHour: number,
  firstName: string,
  index = 0
): string {
  const safeName = firstName.trim() || "Fauzan";
  const templates =
    wibHour >= 4 && wibHour < 11
      ? [
          `Pagi, ${safeName}`,
          `Selamat pagi, ${safeName}`,
          `Hai pagi, ${safeName}`,
        ]
      : wibHour >= 11 && wibHour < 15
      ? [
          `Siang, ${safeName}`,
          `Selamat siang, ${safeName}`,
          `Halo siang, ${safeName}`,
        ]
      : wibHour >= 15 && wibHour < 18
      ? [
          `Sore, ${safeName}`,
          `Selamat sore, ${safeName}`,
          `Hai sore, ${safeName}`,
        ]
      : [
          `Malam, ${safeName}`,
          `Selamat malam, ${safeName}`,
          `Santai dulu, ${safeName}`,
        ];

  return templates[Math.abs(index) % templates.length];
}

export function getDialoguePool(
  category: DialogueCategory,
  safeRemainingExpense: number
): readonly DialogueEntry[] {
  const formattedSafe = formatRupiah(safeRemainingExpense);

  switch (category) {
    case "onboarding":
      return [
        {
          id: "onb-1",
          expression: "HAPPY",
          message: "Halo! Aku Lumo. Mulai pelan-pelan aja—isi satu langkah di Setup Awal yuk.",
        },
        {
          id: "onb-2",
          expression: "WINK",
          message: "Selamat datang! Nggak perlu langsung rapi semua, satu catatan kecil udah keren.",
        },
        {
          id: "onb-3",
          expression: "IDLE",
          message: "Coba catat uang saku pertama atau jadwal sekolahmu biar aku makin kebantu nemenin.",
        },
        {
          id: "onb-4",
          expression: "CHEER",
          message: "Senang ketemu kamu! Kita bangun ritme santai tapi jalan terus bareng-bareng ya.",
        },
        {
          id: "onb-5",
          expression: "BLUSH",
          message: "Kalau bingung mulai dari mana, tekan tombol mic di tengah buat ngobrol singkat aja.",
        },
      ];
    case "all_clear":
      return [
        {
          id: "clr-1",
          expression: "CHEER",
          message: "Semua tugas dan habit hari ini tuntas! Waktunya istirahat tanpa rasa bersalah.",
        },
        {
          id: "clr-2",
          expression: "HAPPY",
          message: "Mantap banget, hari ini beres total. Kamu boleh santai sejenak!",
        },
        {
          id: "clr-3",
          expression: "WINK",
          message: "Nihil beban hari ini—ritmemu lagi cakep banget.",
        },
        {
          id: "clr-4",
          expression: "BLUSH",
          message: "Bangga sih sama kamu hari ini. Jangan lupa minum air dan tidur cukup ya.",
        },
        {
          id: "clr-5",
          expression: "CHEER",
          message: "Daftar hari ini bersih! Mau lanjut hobi atau rebahan tenang?",
        },
      ];
    case "busy_or_overdue":
      return [
        {
          id: "bsy-1",
          expression: "FOCUS",
          message: "Ada beberapa tugas menunggu—pilih satu paling ringan dulu, nggak usah sekaligus.",
        },
        {
          id: "bsy-2",
          expression: "IDLE",
          message: "Kalau hari ini padat, geser yang nggak mendesak ke besok juga sah-sah aja.",
        },
        {
          id: "bsy-3",
          expression: "FOCUS",
          message: "Satu langkah kecil lebih bagus daripada diam. Mau coba Mode Fokus 15 menit?",
        },
        {
          id: "bsy-4",
          expression: "THINKING",
          message: "Tenang, nggak perlu panik sama tumpukan tugas. Kita cicil satu-satu ya.",
        },
        {
          id: "bsy-5",
          expression: "WINK",
          message: "Sisa batas jajan amanmu ${formattedSafe}. Sambil ngerjain tugas, tetap ingat jaga ritme.".replace(
            "${formattedSafe}",
            formattedSafe
          ),
        },
      ];
    case "budget_tight":
      return [
        {
          id: "bgt-1",
          expression: "THINKING",
          message: `Sisa batas jajan amanmu tinggal ${formattedSafe}. Pelan-pelan rem dulu ya.`,
        },
        {
          id: "bgt-2",
          expression: "IDLE",
          message: "Jajan bulan ini mulai mepet. Coba bawa minum dari rumah biar makin aman.",
        },
        {
          id: "bgt-3",
          expression: "WINK",
          message: `Batas jajan tersisa ${formattedSafe}. Nggak apa-apa, kita atur pelan-pelan sampai akhir bulan.`,
        },
        {
          id: "bgt-4",
          expression: "THINKING",
          message: "Sebelum beli sesuatu hari ini, tanya sebentar: ini perlu sekarang atau bisa nanti?",
        },
        {
          id: "bgt-5",
          expression: "HAPPY",
          message: "Tetap tenang! Nggak perlu merasa bersalah—sadar anggaran aja udah langkah besar.",
        },
      ];
    case "morning":
      return [
        {
          id: "mrn-1",
          expression: "HAPPY",
          message: "Pagi! Ambil satu target kecil hari ini, sisanya kita urus pelan-pelan.",
        },
        {
          id: "mrn-2",
          expression: "IDLE",
          message: "Hari baru, energi baru. Jangan lupa sarapan dan cek jadwalmu sebentar.",
        },
        {
          id: "mrn-3",
          expression: "WINK",
          message: `Pagi cerah! Sisa batas jajan aman bulan ini masih ${formattedSafe}.`,
        },
        {
          id: "mrn-4",
          expression: "CHEER",
          message: "Yuk mulai ringan—satu centang habit pagi bikin mood seharian lebih enak.",
        },
        {
          id: "mrn-5",
          expression: "IDLE",
          message: "Kalau ada PR baru nanti, tinggal ucapin lewat tombol mic di tengah ya.",
        },
      ];
    case "afternoon":
      return [
        {
          id: "aft-1",
          expression: "IDLE",
          message: "Siang! Masih semangat? Minum air dulu biar fokus nggak gampang drop.",
        },
        {
          id: "aft-2",
          expression: "HAPPY",
          message: "Setengah hari udah lewat. Kalau sempat jajan tadi, catat kilat aja biar aman.",
        },
        {
          id: "aft-3",
          expression: "WINK",
          message: `Rehat sebentar juga penting. Sisa jajan amanmu ${formattedSafe}.`,
        },
        {
          id: "aft-4",
          expression: "THINKING",
          message: "Habis ini mau lanjut beresin satu tugas ringan atau istirahat 10 menit dulu?",
        },
        {
          id: "aft-5",
          expression: "IDLE",
          message: "Nggak harus selalu kencang—yang penting ritmemu tetap jalan hari ini.",
        },
      ];
    case "evening":
      return [
        {
          id: "evn-1",
          expression: "IDLE",
          message: "Sore! Cek sebentar apakah ada PR baru atau jajan hari ini yang belum dicatat.",
        },
        {
          id: "evn-2",
          expression: "HAPPY",
          message: "Pulang sekolah pasti capek. Santai dulu sebentar sebelum sentuh tugas ya.",
        },
        {
          id: "evn-3",
          expression: "WINK",
          message: "Kalau sore ini masih ada habit kecil tersisa, sekarang waktu yang pas.",
        },
        {
          id: "evn-4",
          expression: "BLUSH",
          message: "Makasih udah bertahan sejauh ini hari ini. Kamu udah berusaha cukup baik.",
        },
        {
          id: "evn-5",
          expression: "IDLE",
          message: `Sisa batas jajan amanmu ${formattedSafe}. Malam nanti tinggal tutup hari dengan tenang.`,
        },
      ];
    case "night":
      return [
        {
          id: "ngt-1",
          expression: "SLEEPY",
          message: "Sudah malam nih. Kalau ada yang belum beres, besok kita lanjut pelan-pelan.",
        },
        {
          id: "ngt-2",
          expression: "SLEEPY",
          message: "Waktunya pelan-pelan meredup. Istirahat yang cukup bikin besok lebih ringan.",
        },
        {
          id: "ngt-3",
          expression: "BLUSH",
          message: "Jangan begadang cuma buat mikirin tugas yang belum selesai—tidur dulu ya.",
        },
        {
          id: "ngt-4",
          expression: "IDLE",
          message: "Malam tenang gini enak buat centang habit terakhir lalu tarik selimut.",
        },
        {
          id: "ngt-5",
          expression: "SLEEPY",
          message: "Lumo juga udah mulai ngantuk nih… sampai jumpa besok pagi!",
        },
      ];
  }
}

export const TAP_REACTIONS_GENERAL: readonly DialogueEntry[] = [
  { id: "tap-1", expression: "WINK", message: "Hehe, halo! Ada yang bisa Lumo bantu?" },
  { id: "tap-2", expression: "BLUSH", message: "Duh, jadi malu diketuk-ketuk terus." },
  { id: "tap-3", expression: "CHEER", message: "Semangat ya! Aku selalu di pojok sini nemenin kamu." },
  { id: "tap-4", expression: "HAPPY", message: "Kecil-kecil tapi konsisten—itu rahasia menang paling santai." },
  { id: "tap-5", expression: "WINK", message: "Udah minum air belum hari ini? Lumo cuma ngingetin." },
  { id: "tap-6", expression: "BLUSH", message: "Pencetanmu lembut banget, Lumo jadi tambah terang!" },
  { id: "tap-7", expression: "HAPPY", message: "Kalau kepala lagi penuh, lempar aja ceritamu ke tombol mic." },
  { id: "tap-8", expression: "IDLE", message: "Boleh kok istirahat 5 menit tanpa rasa bersalah." },
  { id: "tap-9", expression: "CHEER", message: "Tiap tugas yang beres bikin XP Lumo ikut naik!" },
  { id: "tap-10", expression: "WINK", message: "Fun fact: hantu kecil kayak aku nggak pernah takut PR." },
  { id: "tap-11", expression: "HAPPY", message: "Satu centang kecil hari ini tetap dihitung kemajuan." },
  { id: "tap-12", expression: "BLUSH", message: "Makasih udah sering mampir ke Lumo ya!" },
];

export const TAP_REACTIONS_NIGHT: readonly DialogueEntry[] = [
  { id: "tapn-1", expression: "SLEEPY", message: "Hoaaam… masih melek ya? Jangan terlalu larut." },
  { id: "tapn-2", expression: "SLEEPY", message: "Pelan-pelan ya ketuknya, Lumo lagi setengah tidur nih." },
  { id: "tapn-3", expression: "BLUSH", message: "Teman begadang boleh, tapi tidur cukup tetap nomor satu." },
];

export const DIZZY_REACTIONS: readonly DialogueEntry[] = [
  { id: "diz-1", expression: "DIZZY", message: "Aduh… puyeng! Pelan-pelan ketuknya dong~" },
  { id: "diz-2", expression: "DIZZY", message: "Waduh, layar Lumo ikut muter-muter nih!" },
  { id: "diz-3", expression: "DIZZY", message: "Eh eh eh—berhenti dulu, bintangnya jadi banyak banget!" },
];

export function resolveDialogueCategory(input: LumoDialogueInput): DialogueCategory {
  const {
    wibHour,
    pendingTaskCount,
    completedHabitsToday,
    totalHabitsToday,
    safeRemainingExpense,
    hasFinanceBasis = true,
    isOnboarding = false,
    isBudgetTight = false,
  } = input;

  if (isOnboarding) return "onboarding";
  if (
    totalHabitsToday > 0 &&
    completedHabitsToday === totalHabitsToday &&
    pendingTaskCount === 0
  ) {
    return "all_clear";
  }
  if (wibHour >= 22 || wibHour < 5) return "night";
  if (isBudgetTight && hasFinanceBasis && safeRemainingExpense >= 0) {
    return "budget_tight";
  }
  if (pendingTaskCount > 0) return "busy_or_overdue";
  if (wibHour >= 5 && wibHour < 11) return "morning";
  if (wibHour >= 11 && wibHour < 15) return "afternoon";
  if (wibHour >= 15 && wibHour < 19) return "evening";
  return "night";
}

export function getTapReaction(params: {
  wibHour: number;
  lastId: string | null;
  isDizzy?: boolean;
  rng?: () => number;
}): DialogueEntry {
  if (params.isDizzy) {
    return pickNextItem(DIZZY_REACTIONS, params.lastId, params.rng);
  }
  const isNight = params.wibHour >= 22 || params.wibHour < 5;
  const pool = isNight
    ? [...TAP_REACTIONS_NIGHT, ...TAP_REACTIONS_GENERAL]
    : TAP_REACTIONS_GENERAL;
  return pickNextItem(pool, params.lastId, params.rng);
}

export function buildLumoDialogue(input: LumoDialogueInput): {
  expression: LumoExpression;
  message: string;
  category: DialogueCategory;
  entryId: string;
} {
  const category = resolveDialogueCategory(input);
  const pool = getDialoguePool(category, input.safeRemainingExpense);
  const first = pool[0];
  return {
    expression: first.expression,
    message: first.message,
    category,
    entryId: first.id,
  };
}
