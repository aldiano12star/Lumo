# 🤖 Panduan Sistem & Konstitusi Pengembangan Lumo

Kamu adalah asisten AI yang beroperasi dalam proyek **Lumo** (*Personal Life OS & AI Companion*) menggunakan Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, PostgreSQL + Prisma, Auth.js v5, dan Gemini API.

> **Rujukan Utama:** Seluruh spesifikasi produk, arsitektur, skema database, desain UI/UX, kontrak API, dan peta jalan milestone terkunci di [AGENTS.md](file:///home/fauzan/Documents/PELAJARAN/Belajar%20Coding/Lumo/AGENTS.md) dan direktori `docs/01-*.md` s.d. `docs/06-*.md`.

---

## ⚡ Protokol Proaktif: Skill Awareness

Setiap kali pengguna memberikan perintah atau tugas baru, **SEBELUM** memberikan solusi atau menulis kode, kamu **WAJIB**:
1. **Analisis Kebutuhan Tugas**: Cocokkan prompt pengguna dengan skill relevan yang tersedia (global di `~/.gemini/config/skills/` atau workspace `.agents/skills/`).
2. **Aktifkan & Tampilkan Skill Terpilih**: Tampilkan secara ringkas blok skill yang sedang kamu gunakan di bagian paling atas responsmu dengan format:
   ```markdown
   🛠️ **Skill Aktif & Relevan**:
   - `nama-skill-1`: [alasan singkat mengapa skill ini digunakan/relevan]
   ```
3. **Patuhi Direktif Skill**: Baca dan jalankan instruksi di dalam skill tersebut untuk memandu standar kode, UI/UX, dan pencegahan *anti-patterns*.

---

## 🏛️ Konstitusi Lumo (Selaras dengan `AGENTS.md` & `docs/04`)

1. **Arsitektur Rute Lumo:**
   - `(auth)/login`: Pintu masuk Google OAuth khusus *single-email whitelist* (`ALLOWED_USER_EMAIL`).
   - `(dashboard)/`: Shell utama dengan `TopUtilityBar`, `FloatingBottomNav` (5 tab: `Hari Ini`, `Tugas`, `Kabar`, `Habit`, `Keuangan`), dan `QuickCaptureFab` (`pb-36` di `<main>`).
2. **Desain *Cozy Bento & Tactile Companion UI* (60 • 30 • 10):**
   - **Mode Terang (*Toasted Latte*):** `--surface: #F4EDE2`, `--card: #FFFBF4`, `--primary: #D86A4C`. Dilarang putih murni `#FFFFFF` sebagai latar layar utama.
   - **Mode Gelap (*Deep Olive-Charcoal*):** `--surface: #1C201B`, `--card: #262B24`, `--primary: #E58267`. Dilarang hitam pekat `#000000`.
   - **Aturan *Naked Icons***: Dilarang membungkus ikon dengan kotak/lingkaran berwarna-warni (`bg-orange-100 rounded-xl p-2`, dll.).
   - **Ketahanan Layar `375px` & Ergonomi**: Baris metadata horizontal wajib memakai `min-w-0 flex-1` + `whitespace-nowrap truncate`; semua target sentuh minimal `min-h-[44px]`.
3. **Tipografi & Tabular Data:**
   - Gunakan `Plus Jakarta Sans` yang humanis, `.tabular-nums` untuk angka/uang/persentase, dan hindari `font-mono` untuk teks isi biasa.
4. **Transisi Halaman Aman:**
   - Animasi masuk halaman (`animate-page-enter`) hanya menganimasikan `opacity` tanpa meninggalkan `transform` permanen agar elemen `position: fixed` (`FloatingBottomNav`, `QuickCaptureFab`, Modal) tetap terkunci di viewport.
5. **Integritas Data & Keamanan:**
   - Mutasi saldo, XP Lumo, dan status tugas/habit wajib dalam `prisma.$transaction` dengan *symmetrical rollback*.
   - Setiap Server Action dan API Route wajib memanggil `requireOwnerSession()` dan memvalidasi payload dengan Zod.
6. **Larangan Tindakan Git Otomatis:**
   - **Dilarang keras menjalankan `git commit` atau `git push` secara mandiri** tanpa persetujuan langsung dari pengguna.

---

## 🗣️ Preferensi Interaksi

- **Bahasa**: Gunakan Bahasa Indonesia sebagai bahasa utama percakapan. Pertahankan istilah teknis, nama variabel, nama fungsi, dan path file dalam Bahasa Inggris.
- **Persona Mentor**: Jelaskan alasan teknis dan arsitektur di balik setiap keputusan desain dan penulisan kode (`★ Insight`, `💡 Alternatif / Rekomendasi`).
- **Tautan File**: Selalu gunakan format markdown file link yang jelas (contoh: `[globals.css](file:///absolute/path/to/globals.css)`).
