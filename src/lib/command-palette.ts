export type LabTabId =
  | "all"
  | "visual"
  | "study"
  | "relaksasi"
  | "data"
  | "bot";

export const VALID_LAB_TABS: readonly LabTabId[] = [
  "all",
  "visual",
  "study",
  "relaksasi",
  "data",
  "bot",
] as const;

export function parseLabTabParam(
  raw: string | string[] | null | undefined
): LabTabId {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "belajar") return "study";
  if (val === "zen" || val === "rehat" || val === "bubble") return "relaksasi";
  if (val === "memories" || val === "kenangan") return "data";
  if (val === "integration" || val === "audio" || val === "telegram") return "bot";
  if (val === "system" || val === "sistem" || val === "games" || val === "permainan") {
    return "all";
  }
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
  // 1. Navigasi Cepat (termasuk fitur yang sudah naik kelas ke aplikasi utama)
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
    label: "Kebiasaan, Taman & Hutan Kenangan",
    hint: "/habit",
    keywords: [
      "habit",
      "salat",
      "rutin",
      "kebiasaan",
      "streak",
      "quest",
      "fokus",
      "hutan",
      "pohon",
      "hutan kenangan",
    ],
    href: "/habit",
  },
  {
    id: "nav-finance",
    group: "nav",
    label: "Keuangan 80/20",
    hint: "/keuangan",
    keywords: [
      "uang",
      "jajan",
      "saldo",
      "dompet",
      "tabungan",
      "pemasukan",
      "pengeluaran",
    ],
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
    id: "open-lumo-wrapped",
    group: "nav",
    label: "Lumo Wrapped Bulanan",
    hint: "/rapor#wrapped",
    keywords: ["wrapped", "poster", "png", "rekap bulanan", "bulanan"],
    href: "/rapor#wrapped",
  },
  {
    id: "nav-settings",
    group: "nav",
    label: "Pengaturan, Tema Studio, Passkey & Cuaca",
    hint: "/pengaturan",
    keywords: [
      "notifikasi",
      "telegram",
      "ekspor",
      "profil",
      "tema",
      "studio",
      "theme",
      "warna",
      "grain",
      "passkey",
      "sidik jari",
      "biometrik",
      "cuaca",
      "lokasi",
      "setelan",
    ],
    href: "/pengaturan",
  },
  {
    id: "open-ocr-capture",
    group: "nav",
    label: "Scan Struk Belanja (OCR)",
    hint: "Quick Capture",
    keywords: ["ocr", "struk", "nota", "scan", "belanja", "foto struk"],
  },
  {
    id: "open-kamar-lumo",
    group: "nav",
    label: "Kamar Lumo & Toko Koin",
    hint: "/kamar",
    keywords: ["kamar", "toko", "koin", "dekorasi", "kucing", "lumo"],
    href: "/kamar",
  },
  {
    id: "open-kartu-3d",
    group: "nav",
    label: "Kartu Pencapaian 3D",
    hint: "/kamar?tab=kartu",
    keywords: ["kartu", "pencapaian", "holografik", "lencana", "rahasia", "3d"],
    href: "/kamar?tab=kartu",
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
    id: "lab-visual",
    group: "lab",
    label: "Visual: Studio Maskot & Toples Fisika",
    hint: "Tab Visual",
    keywords: ["maskot", "rive", "toples", "fisika", "bola"],
    href: "/lab?tab=visual",
  },
  {
    id: "lab-study",
    group: "lab",
    label: "Belajar: Flashcard & Catatan Rumus",
    hint: "Tab Belajar",
    keywords: [
      "kartu",
      "flashcard",
      "fsrs",
      "hafalan",
      "review",
      "spaced repetition",
      "rumus",
      "latex",
      "katex",
      "mermaid",
      "diagram",
      "catatan",
      "prompt ai",
    ],
    href: "/lab?tab=study",
  },
  {
    id: "lab-relaksasi",
    group: "lab",
    label: "Rehat Anti-Stres: Gelembung & Pasir Zen",
    hint: "Tab Relaksasi",
    keywords: [
      "gelembung",
      "bubble",
      "pasir",
      "zen",
      "rehat",
      "santai",
      "anti-stres",
    ],
    href: "/lab?tab=relaksasi",
  },
  {
    id: "lab-data",
    group: "lab",
    label: "Data: Heatmap 365 Hari",
    hint: "Tab Data",
    keywords: ["heatmap", "365", "kalender", "aktivitas", "data"],
    href: "/lab?tab=data",
  },
  {
    id: "lab-bot",
    group: "lab",
    label: "Bot Telegram 2-Arah",
    hint: "Tab Bot",
    keywords: [
      "telegram",
      "bot",
      "webhook",
      "chat",
      "perintah",
    ],
    href: "/lab?tab=bot",
  },

  // 3. Kontrol Audio & Musik Latar Instan
  {
    id: "audio-mute",
    group: "audio",
    label: "Bisukan / Bunyikan Semua Audio",
    keywords: ["mute", "bisu", "hening", "unmute", "suara", "audio"],
  },
  {
    id: "audio-next-track",
    group: "audio",
    label: "Ganti Musik Latar (Track Berikutnya)",
    keywords: ["ganti", "next", "skip", "musik", "bgm", "track", "lagu"],
  },
  {
    id: "bgm-idle-1",
    group: "audio",
    label: "Putar Musik: Idle 1",
    keywords: ["idle", "idle 1", "santai", "musik", "bgm", "putar"],
  },
  {
    id: "bgm-idle-2",
    group: "audio",
    label: "Putar Musik: Idle 2",
    keywords: ["idle", "idle 2", "alternatif", "musik", "bgm", "putar"],
  },
  {
    id: "bgm-focus-1",
    group: "audio",
    label: "Putar Musik: Fokus",
    keywords: ["fokus", "belajar", "musik", "bgm", "putar", "focus"],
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
    label: "Cek Ulang Cuaca Lokasi Saat Ini",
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
