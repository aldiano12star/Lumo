# 04 — UI/UX Design Manifesto: Cozy Bento & Tactile Companion UI

---

## 1. IDENTITAS ESTETIKA & ATURAN PROPORSI 60 • 30 • 10

**Lumo** mengadopsi karakter desain **Cozy Bento & Tactile Companion UI**: antarmuka pendamping pribadi yang hangat, lembut di mata pada siang maupun malam hari, serta terasa seperti buku catatan kertas organik yang dipadukan dengan kartu bento modern.

Seluruh komposisi warna wajib mematuhi hukum proporsi **60 • 30 • 10**:
1. **60% Dominan (Kanvas Layar Utama / `--surface`):**
   * **Mode Terang (*Toasted Latte*):** `#F4EDE2` — krem hangat kertas latte yang meredam silau layar (dilarang menggunakan putih murni `#FFFFFF` sebagai latar utama layar).
   * **Mode Gelap (*Deep Olive-Charcoal*):** `#1C201B` — arang zaitun hangat yang tenang di ruang gelap (dilarang menggunakan hitam pekat `#000000` atau biru-ungu dingin).
2. **30% Sekunder (Kartu Bento & Struktur / `--card` & `--surface-container`):**
   * **Mode Terang:** `--card: #FFFBF4` (*Warm Ivory*), `--surface-container: #EAE0D2` (*Warm Sand*), `--edge: #DED2C2` (*Soft Clay Border*).
   * **Mode Gelap:** `--card: #262B24` (*Elevated Olive-Slate*), `--surface-container: #31372E` (*Muted Moss Slate*), `--edge: #3D4539` (*Warm Olive Border*).
3. **10% Aksen (Tombol Aksi, Fokus, Progres & Lumo Glow):**
   * **Mode Terang:** `--primary: #D86A4C` (*Warm Terracotta*), `--primary-hover: #C2583B`, `--accent-amber: #D98A2B` (*Warm Honey Amber*).
   * **Mode Gelap:** `--primary: #E58267` (*Soft Terracotta*), `--primary-hover: #EE957D`, `--accent-amber: #F0A848` (*Soft Golden Honey*).

---

## 2. KODE LENGKAP `src/app/globals.css` (TAILWIND CSS V4 LOCKED)

> **PERINGATAN ARSITEKTUR:** Baris `@custom-variant dark (&:where(.dark, .dark *));` di bawah `@import "tailwindcss";` **WAJIB** dipertahankan agar tombol pengubah tema manual di dalam aplikasi selalu mengalahkan pengaturan tema sistem operasi pengguna. Jangan pernah menaruh kode warna hex statis di dalam blok `@theme`.

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  /* 60% Dominan - Toasted Latte */
  --surface: #F4EDE2;

  /* 30% Sekunder - Warm Ivory & Sand */
  --card: #FFFBF4;
  --surface-container: #EAE0D2;
  --surface-container-low: #EFE7DB;
  --edge: #DED2C2;

  /* Tipografi Kontras Tinggi - Deep Espresso Ink */
  --ink: #241E1A;
  --ink-secondary: #5C5149;
  --ink-muted: #85786E;

  /* 10% Aksen - Warm Terracotta & Honey Amber */
  --primary: #D86A4C;
  --primary-hover: #C2583B;
  --primary-foreground: #FFFBF4;
  --accent-amber: #D98A2B;

  /* Semantik Terkalibrasi */
  --success: #2E7D5B;
  --warning: #C97A1E;
  --danger: #C84646;
}

.dark {
  /* 60% Dominan - Deep Olive-Charcoal */
  --surface: #1C201B;

  /* 30% Sekunder - Elevated Olive-Slate */
  --card: #262B24;
  --surface-container: #31372E;
  --surface-container-low: #212520;
  --edge: #3D4539;

  /* Tipografi Kontras Tinggi - Warm Alabaster */
  --ink: #EFEAE1;
  --ink-secondary: #B8B0A4;
  --ink-muted: #8A8277;

  /* 10% Aksen - Soft Terracotta & Golden Honey */
  --primary: #E58267;
  --primary-hover: #EE957D;
  --primary-foreground: #1C201B;
  --accent-amber: #F0A848;

  /* Semantik Terkalibrasi */
  --success: #52B788;
  --warning: #F4A949;
  --danger: #F07171;
}

@theme inline {
  --color-surface: var(--surface);
  --color-card: var(--card);
  --color-surface-container: var(--surface-container);
  --color-surface-container-low: var(--surface-container-low);
  --color-edge: var(--edge);

  --color-ink: var(--ink);
  --color-ink-secondary: var(--ink-secondary);
  --color-ink-muted: var(--ink-muted);

  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent-amber: var(--accent-amber);

  --color-success: var(--success);
  --color-warning: var(--warning);
  --color-danger: var(--danger);
}

@layer base {
  html,
  body {
    background-color: var(--surface);
    color: var(--ink);
    -webkit-tap-highlight-color: transparent;
  }
}
```

---

## 3. SPESIFIKASI KOMPONEN SIGNATURE LUMO OS

1. **Karakter Maskot `LumoAvatar.tsx` (Vektor SVG Ringan `< 4 KB`):**
   * Siluet roh cahaya membulat lembut dengan gradasi radial amber-peach hangat (`#F6B26B` $\rightarrow$ `#E58267`), rona pipi terakota lembut, dan percikan cahaya kecil.
   * Mendukung 5 status ekspresi dinamis: `IDLE` (mata bulat ramah + kedipan lembut), `HAPPY` (mata melengkung tersenyum + kilau bintang), `SLEEPY` (mata terpejam santai + ikon `zZ`), `THINKING` (mata melirik fokus saat memproses AI), dan `BRIEFING` (membawa lembaran kabar/catatan pagi).
   * Menggunakan animasi CSS ringan (`translateY` halus 3–4px), bebas video/GIF berat.
2. **Glassmorphic Floating Bottom Nav (`FloatingBottomNav.tsx`):**
   * Bilah navigasi transparan melayang di bagian bawah layar (`fixed bottom-4 inset-x-4 max-w-md mx-auto z-40 rounded-full border border-edge bg-card/80 backdrop-blur-xl shadow-lg px-2 py-1.5`).
   * Menampilkan tepat 5 tab sejajar: **`Hari Ini` | `Tugas` | `Kabar` | `Habit` | `Keuangan`**.
   * Tab aktif ditandai dengan indikator pil lembut atau aksen `--primary` (`text-primary font-semibold`) tanpa kotak ikon warna-warni.
3. **Floating Action Button (`QuickCaptureFab.tsx`):**
   * Ditempatkan konsisten di sudut kanan bawah tepat di atas bilah navigasi (`fixed bottom-24 right-4 sm:right-6 z-40 h-14 px-5 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center gap-2 font-semibold active:scale-95 transition-transform`).
   * Kontainer utama setiap halaman (`<main>`) wajib menyertakan padding bawah `pb-36` agar daftar transaksi, habit, maupun kartu tugas paling bawah tidak pernah tertutup oleh FAB maupun *Floating Bottom Nav*.
4. **Tactile Memo-Slip & Pin (Modul Tugas):**
   * Kartu tugas di sub-tab `Tugas` disusun dalam grid 2-kolom (`grid-cols-2 gap-3`) bergaya lembar kertas memo (`rounded-2xl bg-card border border-edge p-3.5 shadow-xs`).
   * Item yang disematkan (*Pinned*) menampilkan ilustrasi pin terakota kecil di sudut kanan atas kartu.
   * Saat tombol **`✓ Selesai`** ditekan, kartu menampilkan lencana stempel hangat bertuliskan **`BERES`** sebelum berpindah ke tab `Selesai`.

---

## 4. HUKUM DESAIN & ERGONOMI WAJIB (ANTI-AI SLOP)

1. **Aturan *Naked Icons*:**
   * Dilarang keras membungkus ikon dengan kotak atau lingkaran berwarna-warni (`bg-orange-100 rounded-xl p-2`, dll.). Gunakan ikon Lucide secara bersih langsung di atas permukaan (`h-5 w-5 text-ink-secondary` atau `text-primary`).
2. **Ketahanan Layout Layar Sempit (`375px`):**
   * Setiap baris metadata horizontal (seperti `Mapel • Tenggat` atau `Tanggal • Kantong`) wajib membungkus kontainer teks dengan `min-w-0 flex-1` dan menerapkan `flex flex-row items-center gap-1.5 whitespace-nowrap truncate` agar teks tidak pernah patah bersusun vertikal pada layar HP `375px`.
   * Judul kartu tugas di grid 2-kolom wajib menggunakan `line-clamp-2` agar tinggi kartu tetap seragam.
3. **Standar Ergonomi Sentuh (`min-h-[44px]`):**
   * Seluruh tombol, tab navigasi, kotak checklist habit, stepper `[-]`/`[+]`, chip filter mapel, dan tombol numpad kalkulator wajib memiliki tinggi area sentuh minimal `44px` (`min-h-[44px]`).
4. **Label Tombol Lugas:**
   * Gunakan teks tombol singkat dan langsung ke aksi (contoh: `"Simpan"`, `"Tandai Selesai"`, `"Transfer"`, `"Mulai Fokus"`), hindari penjelasan panjang di dalam tanda kurung pada label tombol.
