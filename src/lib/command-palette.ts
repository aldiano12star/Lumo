export type LabTabId =
  | "all"
  | "study"
  | "games"
  | "visual"
  | "memories"
  | "system"
  | "audio"
  | "integration";

export const VALID_LAB_TABS: readonly LabTabId[] = [
  "all",
  "study",
  "games",
  "visual",
  "memories",
  "system",
  "audio",
  "integration",
] as const;

export function parseLabTabParam(
  raw: string | string[] | null | undefined
): LabTabId {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "belajar") return "study";
  if (val === "sistem") return "system";
  if (
    typeof val === "string" &&
    (VALID_LAB_TABS as readonly string[]).includes(val)
  ) {
    return val as LabTabId;
  }
  return "all";
}

export type CommandGroupId = "nav" | "lab" | "audio" | "theme";

export interface CommandPaletteItem {
  id: string;
  group: CommandGroupId;
  label: string;
  hint?: string;
  keywords: readonly string[];
  href?: string;
}

export const COMMAND_GROUP_LABELS: Record<CommandGroupId, string> = {
  nav: "Navigasi Cepat",
  lab: "Lompat Modul /lab",
  audio: "Kontrol Audio & Suasana",
  theme: "Tema & Aksi Cepat",
};

export const COMMAND_PALETTE_ITEMS: readonly CommandPaletteItem[] = [
  // 1. Navigasi Cepat
  {
    id: "nav-home",
    group: "nav",
    label: "Hari Ini (Beranda)",
    hint: "/",
    keywords: ["beranda", "home", "dashboard", "lumo", "ringkasan"],
    href: "/",
  },
  {
    id: "nav-tasks",
    group: "nav",
    label: "Tugas & Nilai Akademik",
    hint: "/tugas",
    keywords: ["pr", "ulangan", "ujian", "nilai", "jadwal", "mapel", "sekolah"],
    href: "/tugas",
  },
  {
    id: "nav-habit",
    group: "nav",
    label: "Kebiasaan & Fokus",
    hint: "/habit",
    keywords: ["habit", "salat", "rutin", "kebiasaan", "streak", "quest", "fokus"],
    href: "/habit",
  },
  {
    id: "nav-finance",
    group: "nav",
    label: "Keuangan 80/20",
    hint: "/keuangan",
    keywords: ["uang", "jajan", "saldo", "dompet", "tabungan", "pemasukan", "pengeluaran"],
    href: "/keuangan",
  },
  {
    id: "nav-report",
    group: "nav",
    label: "Rapor Mingguan",
    hint: "/rapor",
    keywords: ["evaluasi", "mingguan", "rapor", "laporan", "weekly"],
    href: "/rapor",
  },
  {
    id: "nav-settings",
    group: "nav",
    label: "Pengaturan",
    hint: "/pengaturan",
    keywords: ["notifikasi", "telegram", "ekspor", "profil", "tema", "setelan"],
    href: "/pengaturan",
  },
  {
    id: "nav-lab",
    group: "nav",
    label: "Lab Eksperimen Lumo",
    hint: "/lab",
    keywords: ["sandbox", "fitur", "eksperimen", "beta", "lab"],
    href: "/lab",
  },

  // 2. Lompat Modul /lab
  {
    id: "lab-study",
    group: "lab",
    label: "Belajar: Flashcard, Mindmap & Rumus",
    hint: "Tab Belajar",
    keywords: [
      "kartu",
      "flashcard",
      "fsrs",
      "hafalan",
      "review",
      "spaced repetition",
      "mindmap",
      "peta konsep",
      "rumus",
      "latex",
      "katex",
      "mermaid",
      "diagram",
      "catatan",
      "jam emas",
      "peak focus",
      "analitik fokus",
    ],
    href: "/lab?tab=belajar",
  },
  {
    id: "lab-games",
    group: "lab",
    label: "Permainan: Kamar, Boss & Mini-Game",
    hint: "Tab Permainan",
    keywords: [
      "kamar",
      "toko",
      "koin",
      "boss",
      "rpg",
      "game",
      "mini-game",
      "jeda",
      "dekorasi",
    ],
    href: "/lab?tab=games",
  },
  {
    id: "lab-system",
    group: "lab",
    label: "Sistem: Offline, Passkey, OCR & Tema",
    hint: "Tab Sistem",
    keywords: [
      "offline",
      "sync",
      "dexie",
      "antrean",
      "indexeddb",
      "tema",
      "studio",
      "theme",
      "warna",
      "grain",
      "passkey",
      "sidik jari",
      "biometrik",
      "ocr",
      "struk",
      "nota",
      "scan",
    ],
    href: "/lab?tab=sistem",
  },
  {
    id: "lab-memories",
    group: "lab",
    label: "Kenangan: Hutan, Heatmap & Wrapped",
    hint: "Tab Kenangan",
    keywords: ["hutan", "pohon", "heatmap", "365", "wrapped", "poster", "png"],
    href: "/lab?tab=memories",
  },
  {
    id: "lab-visual",
    group: "lab",
    label: "Visual: Maskot, Toples & Kartu 3D",
    hint: "Tab Visual",
    keywords: ["maskot", "rive", "toples", "fisika", "bola", "holografik", "pencapaian"],
    href: "/lab?tab=visual",
  },
  {
    id: "lab-audio",
    group: "lab",
    label: "Audio & Cuaca Real-Time",
    hint: "Tab Audio",
    keywords: ["suara", "soundscape", "mixer", "cuaca", "langit", "sfx", "musik"],
    href: "/lab?tab=audio",
  },
  {
    id: "lab-integration",
    group: "lab",
    label: "Integrasi: Bot Telegram 2-Arah",
    hint: "Tab Integrasi",
    keywords: ["telegram", "bot", "webhook", "roadmap", "peta"],
    href: "/lab?tab=integration",
  },

  // 3. Kontrol Audio & Suasana Instan
  {
    id: "audio-toggle",
    group: "audio",
    label: "Putar / Jeda Soundscape",
    keywords: ["audio", "musik", "putar", "jeda", "ambient", "play", "pause"],
  },
  {
    id: "preset-idle-cozy",
    group: "audio",
    label: "Preset Audio: Idle Santai",
    keywords: ["santai", "cozy", "pad", "musik", "preset"],
  },
  {
    id: "preset-rain-focus",
    group: "audio",
    label: "Preset Audio: Hujan Fokus",
    keywords: ["hujan", "rain", "fokus", "brown noise", "musik", "belajar"],
  },
  {
    id: "preset-night-calm",
    group: "audio",
    label: "Preset Audio: Malam Tenang",
    keywords: ["malam", "angin", "tidur", "tenang", "musik"],
  },
  {
    id: "audio-mute",
    group: "audio",
    label: "Bisukan / Bunyikan Semua Audio",
    keywords: ["mute", "bisu", "hening", "unmute", "suara"],
  },

  // 4. Tema & Aksi Cepat
  {
    id: "theme-light",
    group: "theme",
    label: "Ganti Tema: Terang",
    keywords: ["light", "siang", "cerah", "latte", "krem"],
  },
  {
    id: "theme-dark",
    group: "theme",
    label: "Ganti Tema: Gelap",
    keywords: ["dark", "malam", "olive", "mode gelap"],
  },
  {
    id: "theme-system",
    group: "theme",
    label: "Ganti Tema: Ikuti Sistem",
    keywords: ["system", "auto", "otomatis", "perangkat"],
  },
  {
    id: "refresh-weather",
    group: "theme",
    label: "Coel & Cek Cuaca Sekarang",
    keywords: ["cuaca", "segar", "refresh", "open meteo", "hujan"],
  },
  {
    id: "open-notif-settings",
    group: "theme",
    label: "Buka Pengaturan Notifikasi",
    keywords: ["pengingat", "push", "cron", "alarm", "jadwal notifikasi"],
    href: "/pengaturan",
  },
] as const;
