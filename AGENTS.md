# AGENTS.md — Konstitusi Utama & Peta Memori Proyek Lumo

> **PERINGATAN KERAS UNTUK AI AGENT:**
> File ini adalah konstitusi tertinggi repositori **Lumo**. Sebelum membaca, membuat, atau memodifikasi satu baris kode pun, kamu WAJIB membaca dokumen SSOT yang relevan di direktori `/docs/`. Dilarang keras berimprovisasi di luar spesifikasi yang telah dikunci.

---

## 1. VISI PROYEK & KLASIFIKASI ARSITEKTUR

* **Nama Aplikasi:** **Lumo** (*Personal Life OS & AI Companion*)
* **Pengguna Tunggal:** Fauzan (Pelajar Kelas 11 SMA — manajemen akademik, kebiasaan harian, keuangan uang saku mingguan, dan rangkuman kabar pagi).
* **Jalur Arsitektur:** **Track A — Transactional Web Application + PWA** (*Mobile-First Companion App* dengan sinkronisasi penuh ke desktop browser).
* **Filosofi Produk:** *Zero-Friction Proactive System*. Melawan rasa malas dan lupa melalui input bahasa natural (*AI Quick Capture*), pengingat terjadwal proaktif (Web Push + Telegram Bot), serta pendamping virtual hangat (**Lumo** — roh cahaya hangat dengan sistem level/XP ringan dan empati anti-menghakimi).
* **Karakter Desain Visual:** *Cozy Bento & Tactile Companion UI* dengan aturan warna **60 • 30 • 10** (*Toasted Latte & Warm Terracotta* pada Mode Terang; *Deep Olive-Charcoal & Soft Terracotta* pada Mode Gelap) serta navigasi bawah *Glassmorphic Floating Pill* transparan dan tombol aksi mengambang (**FAB `+ Quick Capture`**).

---

## 2. PETA LOKASI DOKUMEN SINGLE SOURCE OF TRUTH (SSOT)

Setiap kali mengerjakan tugas tertentu, AI Agent **WAJIB** merujuk file berikut:

1. **`docs/01-PRD-dan-Logika-Bisnis.md`** — Spesifikasi lengkap 5 modul utama, sistem maskot Lumo, rumus keuangan 80/20, aturan pengingat H-3 s.d. H-1, pencatatan nilai, mode fokus, rapor mingguan, dan penanganan *edge cases*.
2. **`docs/02-Arsitektur-dan-SDD.md`** — *Tech stack*, pemisahan Server vs Client Components, hukum manajemen state React (anti-*stale derived state*), integrasi Gemini API, penjadwal Cron eksternal, Telegram Bot, dan strategi cache PWA Service Worker.
3. **`docs/03-Skema-Data-dan-ACID.md`** — Kode lengkap `prisma/schema.prisma`, relasi antar-tabel, dan hukum transaksi atomik (`prisma.$transaction`) beserta mekanisme *strict symmetrical rollback*.
4. **`docs/04-UI-UX-Design-Manifesto.md`** — Undang-undang desain visual, token CSS lengkap (`src/app/globals.css`), konfigurasi Tailwind CSS v4 `@custom-variant dark`, hukum *Naked Icons*, tipografi, tata letak responsif `375px`–`1440px`, dan komponen Lumo SVG.
5. **`docs/05-API-Keamanan-dan-Kontrak.md`** — Kontrak seragam `ActionResponse<T>`, skema validasi **Zod**, otorisasi Google OAuth *Single-Email Whitelist*, proteksi Cron (`CRON_SECRET`), dan daftar lengkap Server Actions / API Routes beserta `revalidatePath`.
6. **`docs/06-Actionable-Task-Breakdown.md`** — Peta jalan eksekusi berurutan dari Milestone 1 hingga selesai.

---

## 3. ATURAN PANTANGAN GLOBAL (GUARDRAILS — WAJIB DIPATUHI)

### A. Larangan Arsitektur & Database
1. **DILARANG Migrasi Destruktif:** Jangan pernah menjalankan `npx prisma db push --force-reset` atau perintah yang menghapus data produksi/lokal. Gunakan `npx prisma migrate dev` secara terukur.
2. **WAJIB Transaksi Atomik (`$transaction`):** Setiap mutasi yang menyentuh saldo keuangan, transfer antar-kantong, status selesai tugas/habit, penggunaan *Streak Shield*, maupun penambahan/penarikan XP Lumo **WAJIB** dibungkus dalam satu `prisma.$transaction` yang simetris saat dibuat, diedit, maupun dibatalkan (*rollback*).
3. **Zero-Trust Validation:** Setiap Server Action dan API Route mutasi wajib memvalidasi sesi pengguna (`ALLOWED_USER_EMAIL`) dan memvalidasi payload menggunakan **Zod** di sisi server sebelum menyentuh database.

### B. Larangan Desain Visual (Anti-AI Slop)
1. **Tailwind CSS v4 Dark Mode Lock:** Pada baris paling atas `src/app/globals.css` tepat di bawah `@import "tailwindcss";`, wajib terdapat `@custom-variant dark (&:where(.dark, .dark *));`. Dilarang mendefinisikan nilai warna statis di dalam blok `@theme` yang menimpa variabel dinamis `:root` dan `.dark`.
2. **Aturan *Naked Icons*:** Dilarang keras membungkus ikon menu, pengaturan, atau kartu dengan kotak/lingkaran berwarna-warni (`bg-orange-100 rounded-xl p-2`, dll.). Tampilkan ikon secara bersih dan proporsional tanpa wadah dekoratif buatan.
3. **Anti-Kontras Buruk & Anti-Neon:** Dilarang menggunakan putih murni (`#FFFFFF`) atau hitam pekat (`#000000`) sebagai latar layar utama (`--surface`). Gunakan palet hangat yang terkunci di `docs/04-UI-UX-Design-Manifesto.md`.
4. **Ketahanan Layout Layar Sempit (`375px`):** Setiap baris metadata horizontal wajib menggunakan `min-w-0 flex-1` pada pembungkus teks dan `flex-row items-center gap-1.5 whitespace-nowrap truncate` agar teks tidak patah bersusun vertikal.
5. **Standar Ergonomi Sentuh:** Seluruh elemen interaktif (tombol, tab, checkbox, stepper, item navigasi) wajib memiliki area sentuh minimal `min-h-[44px]`.

### C. Aturan Pemeliharaan PWA & Verifikasi
1. **Rotasi Cache PWA:** Setiap kali memodifikasi UI, CSS, atau struktur komponen, wajib menaikkan versi `CACHE_NAME` di `public/sw.js` (misal `lumo-cache-v1` -> `lumo-cache-v2`).
2. **Wajib Verifikasi Berlapis:** Sebelum mengklaim sebuah tahap selesai, wajib menjalankan `npx tsc --noEmit` (0 error) dan memeriksa tampilan di viewport Mobile (`375px`) serta Desktop (`1440px`).

---

## 4. STRUKTUR DIREKTORI PROYEK

```text
lumo-app/
├── AGENTS.md
├── docs/
│   ├── 01-PRD-dan-Logika-Bisnis.md
│   ├── 02-Arsitektur-dan-SDD.md
│   ├── 03-Skema-Data-dan-ACID.md
│   ├── 04-UI-UX-Design-Manifesto.md
│   ├── 05-API-Keamanan-dan-Kontrak.md
│   └── 06-Actionable-Task-Breakdown.md
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/
│   ├── icons/
│   │   ├── icon-192x192.png
│   │   └── icon-512x512.png
│   ├── manifest.json
│   └── sw.js
└── src/
    ├── app/
    │   ├── (auth)/
    │   │   └── login/
    │   │       └── page.tsx
    │   ├── (dashboard)/
    │   │   ├── layout.tsx              # Shell Navigasi Floating Pill + FAB Quick Capture
    │   │   ├── page.tsx                # Tab 1: Hari Ini (Beranda Hub)
    │   │   ├── tugas/
    │   │   │   └── page.tsx            # Tab 2: Tugas, Jadwal Mingguan & Nilai Akademik
    │   │   ├── kabar/
    │   │   │   └── page.tsx            # Tab 3: Kabar & Briefing AI Terjadwal
    │   │   ├── habit/
    │   │   │   └── page.tsx            # Tab 4: Kebiasaan Anti-Guilt & Mode Fokus
    │   │   ├── keuangan/
    │   │   │   └── page.tsx            # Tab 5: Keuangan Multi-Kantong & Aturan 80/20
    │   │   ├── rapor/
    │   │   │   └── page.tsx            # Rapor Mingguan Lumo (Sunday Weekly Wrap)
    │   │   └── pengaturan/
    │   │       └── page.tsx            # Jadwal Notifikasi, Mapel/Les, Topik Berita, Telegram
    │   ├── api/
    │   │   ├── auth/[...nextauth]/
    │   │   │   └── route.ts
    │   │   ├── cron/
    │   │   │   └── dispatch/
    │   │   │       └── route.ts        # Endpoint Pemicu Jadwal Pagi/Sore/Malam/Mingguan
    │   │   └── push/
    │   │       └── subscribe/
    │   │           └── route.ts        # Registrasi Web Push Subscription
    │   ├── globals.css
    │   └── layout.tsx
    ├── components/
    │   ├── lumo/
    │   │   ├── LumoAvatar.tsx          # Komponen Vektor SVG Dinamis (5 Ekspresi)
    │   │   ├── LumoCompanionCard.tsx   # Kartu Sapaan & Level/XP di Beranda
    │   │   └── FocusTimerModal.tsx     # Mode Fokus Bareng Lumo (Study Timer)
    │   ├── quick-capture/
    │   │   ├── QuickCaptureFab.tsx     # Tombol Aksi Mengambang Global
    │   │   └── QuickCaptureDrawer.tsx  # Laci Tanya AI (1-Tap Confirm) & Manual Numpad
    │   ├── navigation/
    │   │   ├── FloatingBottomNav.tsx   # Bilah Navigasi Transparan 5 Tab
    │   │   └── TopUtilityBar.tsx       # Sapaan Waktu, Notifikasi Bell, Theme Toggle, Settings
    │   ├── tasks/
    │   ├── news/
    │   ├── habits/
    │   ├── finance/
    │   └── ui/
    ├── lib/
    │   ├── auth.ts                     # Konfigurasi Auth.js + Single-Email Whitelist
    │   ├── prisma.ts                   # Singleton Prisma Client
    │   ├── gemini.ts                   # Klien Gemini API (Quick Capture, Briefing, Rapor)
    │   ├── telegram.ts                 # Pengirim Pesan Bot Telegram API
    │   ├── webpush.ts                  # Pengirim Web Push Notification
    │   ├── xp.ts                       # Kalkulator Level, XP & Rollback Simetris
    │   └── validations/                # Skema Zod per Modul
    └── server/
        └── actions/                    # Server Actions per Modul

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
