# 06 — Actionable Task Breakdown: Peta Jalan Eksekusi Lumo

Eksekusi pembangunan **Lumo** dilakukan secara berurutan dalam **8 Milestone** di bawah ini. Setiap Milestone wajib diselesaikan dan diverifikasi hingga tuntas sebelum melangkah ke Milestone berikutnya.

---

### MILESTONE 1 — Inisialisasi Proyek, Design Tokens & Fondasi PWA
* **Tujuan:** Menyiapkan proyek Next.js 15+ TypeScript dengan konfigurasi Tailwind CSS v4 yang terkunci, menyimpan seluruh dokumen SSOT, dan mengonfigurasi fondasi PWA.
* **Target File:**
  * `AGENTS.md` dan `docs/01-*.md` s.d. `docs/06-*.md`
  * `src/app/globals.css` (dengan `@custom-variant dark (&:where(.dark, .dark *));` dan palet *Toasted Latte* / *Deep Olive-Charcoal*)
  * `src/app/layout.tsx` (font bersih, viewport mobile, inisialisasi tema anti-FOUC)
  * `public/manifest.json`, `public/sw.js` (`CACHE_NAME = "lumo-v1"`), dan `src/components/pwa/ServiceWorkerRegister.tsx`
* **Kriteria Selesai:** `npx tsc --noEmit` lulus dengan 0 error; palet warna terang & gelap terpasang tanpa putih/hitam murni; manifest PWA valid.

---

### MILESTONE 2 — Skema Database PostgreSQL, Seed Data & Otentikasi Whitelist
* **Tujuan:** Membangun seluruh struktur tabel Prisma, mengisi data awal bawaan agar aplikasi langsung siap pakai sejak pertama dibuka, dan mengunci pintu masuk Google OAuth khusus 1 email.
* **Target File:**
  * `prisma/schema.prisma` & migrasi awal (`npx prisma migrate dev --name init_lumo_os`)
  * `prisma/seed.ts` (seed `UserProfile`, 3 `Wallet` (`Tunai`, `E-Wallet`, `Tabungan`), `Subject` awal, 4 slot `NotificationSchedule`, dan 4 `NewsTopic` awal)
  * `src/lib/prisma.ts`, `src/lib/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/(auth)/login/page.tsx`, dan `src/middleware.ts`
* **Kriteria Selesai:** Login dengan email non-whitelist ditolak; login dengan `ALLOWED_USER_EMAIL` berhasil masuk ke dashboard; 3 kantong keuangan dan jadwal default tersedia di database.

---

### MILESTONE 3 — Shell Navigasi Utama, Lumo Avatar SVG & Beranda (`Hari Ini`)
* **Tujuan:** Membangun kerangka antarmuka *Cozy Bento*, navigasi bawah transparan 5 tab, tombol aksi mengambang `FAB + Quick Capture`, karakter vektor **Lumo** dengan 5 ekspresi, serta halaman Beranda terintegrasi.
* **Target File:**
  * `src/components/lumo/LumoAvatar.tsx` (5 ekspresi SVG: `IDLE`, `HAPPY`, `SLEEPY`, `THINKING`, `BRIEFING`) & `src/components/lumo/LumoCompanionCard.tsx`
  * `src/components/navigation/TopUtilityBar.tsx` (sapaan waktu, lonceng riwayat notifikasi, sakelar tema Terang/Gelap, tombol Pengaturan) & `src/components/navigation/FloatingBottomNav.tsx`
  * `src/components/quick-capture/QuickCaptureFab.tsx`
  * `src/app/(dashboard)/layout.tsx` & `src/app/(dashboard)/page.tsx` (Beranda `Hari Ini`)
* **Kriteria Selesai:** Navigasi bawah *Glassmorphic Floating Pill* tampil presisi di `375px` dan `1440px`; sakelar tema Terang/Gelap mengubah seluruh UI secara instan; padding bawah `pb-36` mencegah konten tertutup FAB.

---

### MILESTONE 4 — Modul Keuangan Multi-Kantong & Aturan 80/20
* **Tujuan:** Menyelesaikan siklus penuh pencatatan uang saku mingguan (Tunai, E-Wallet, Tabungan), transfer antar-kantong, numpad kalkulator manual, edit/hapus dengan *symmetrical ACID rollback*, serta grafik analisis 80/20.
* **Target File:**
  * `src/lib/validations/finance.schema.ts` & `src/server/actions/finance.actions.ts`
  * `src/components/finance/WalletCarousel.tsx`, `src/components/finance/Budget8020Card.tsx`, `src/components/finance/FinanceCharts.tsx`, `src/components/finance/ManualNumpadSheet.tsx`, & `src/components/finance/TransactionList.tsx`
  * `src/app/(dashboard)/keuangan/page.tsx`
* **Kriteria Selesai:** Input `EXPENSE`, `INCOME`, dan `TRANSFER` memperbarui saldo kantong secara atomik; rumus 80/20 aman saat pemasukan awal bulan masih Rp0; edit dan hapus transaksi mengembalikan saldo lama dengan presisi 100%.

---

### MILESTONE 5 — Modul Akademik: Tugas Memo-Slip, Jadwal Mingguan & Nilai PTN
* **Tujuan:** Membangun manajemen tugas 2-kolom bergaya kartu memo tertancap (*Pinned*), stempel *"BERES"* + XP & rollback, pita kalender mingguan dengan saran tenggat mapel otomatis, serta pencatatan nilai akademik untuk target perguruan tinggi.
* **Target File:**
  * `src/lib/validations/task.schema.ts`, `src/lib/xp.ts`, & `src/server/actions/academic.actions.ts`
  * `src/components/tasks/TaskMemoGrid.tsx`, `src/components/tasks/TaskFormDrawer.tsx`, `src/components/tasks/WeeklyScheduleStrip.tsx`, & `src/components/tasks/AcademicGradesPanel.tsx`
  * `src/app/(dashboard)/tugas/page.tsx`
* **Kriteria Selesai:** Filter mapel berangka berjalan tanpa *stale state*; tugas `ULANGAN_UJIAN` & `TUGAS_KELOMPOK` otomatis menyalakan `escalateH3`; pembatalan selesai menarik XP Lumo secara simetris; target nilai per mapel opsional berfungsi rapi.

---

### MILESTONE 6 — Modul Habit Anti-Guilt & Mode Fokus Bareng Lumo
* **Tujuan:** Mengimplementasikan pelacakan kebiasaan harian berbasis skor konsistensi bulanan (%), *Streak Shield* otomatis (2x/minggu), stepper kuantitatif, grafik tren mingguan, dan *Cozy Study Timer* (`FocusTimerModal`).
* **Target File:**
  * `src/lib/validations/habit.schema.ts` & `src/server/actions/habit.actions.ts`
  * `src/components/habits/HabitConsistencyHeader.tsx`, `src/components/habits/HabitListClient.tsx`, `src/components/habits/HabitFormDrawer.tsx`, & `src/components/lumo/FocusTimerModal.tsx`
  * `src/app/(dashboard)/habit/page.tsx`
* **Kriteria Selesai:** Centang dan stepper habit langsung memperbarui skor konsistensi & XP Lumo; Mode Fokus berjalan akurat di latar belakang dan otomatis menandai habit tertaut selesai beserta bonus `+20 XP` saat waktu habis.

---

### MILESTONE 7 — Otak AI Gemini: Quick Capture, Halaman Kabar & Rapor Mingguan
* **Tujuan:** Menghubungkan Gemini API untuk menggerakkan fitur input kalimat bebas dengan **Kartu Konfirmasi 1-Tap**, kurasi **Kabar & Briefing Pagi**, serta **Rapor Mingguan Lumo** sebagai teman jujur dan pembimbing.
* **Target File:**
  * `src/lib/gemini.ts`, `src/lib/validations/quickCapture.schema.ts`, `src/server/actions/quick-capture.actions.ts`, & `src/server/actions/system.actions.ts`
  * `src/components/quick-capture/QuickCaptureDrawer.tsx` (Tab *Tanya AI* + *Manual Kilat*)
  * `src/app/(dashboard)/kabar/page.tsx` & `src/app/(dashboard)/rapor/page.tsx`
* **Kriteria Selesai:** Satu kalimat bebas yang memuat pengeluaran, PR, dan habit dipecah akurat menjadi draf konfirmasi 1-tap dan tersimpan atomik; halaman Kabar menampilkan ringkasan berita & *Lumo's Take*; Rapor Mingguan menampilkan evaluasi jujur yang membaurkan kelebihan, kekurangan, dan nasihat praktis.

---

### MILESTONE 8 — Penjadwal Otomatis, Web Push, Telegram Bot, Pengaturan & Audit Akhir
* **Tujuan:** Menyelesaikan mesin penjadwal `/api/cron/dispatch` (Pagi, Sore, Malam, H-3..H-1, Mingguan), integrasi notifikasi Web Push + Bot Telegram, halaman Pengaturan lengkap, serta audit akhir seluruh aplikasi.
* **Target File:**
  * `src/lib/webpush.ts`, `src/lib/telegram.ts`, `src/app/api/push/subscribe/route.ts`, & `src/app/api/cron/dispatch/route.ts`
  * `src/app/(dashboard)/pengaturan/page.tsx`
  * `public/sw.js` (naikkan versi cache ke `"lumo-v2"`)
* **Kriteria Selesai:**
  * Endpoint `/api/cron/dispatch` menolak permintaan tanpa `CRON_SECRET` dan mengeksekusi slot secara idempoten.
  * Notifikasi uji coba berhasil masuk ke Web Push dan Bot Telegram.
  * Audit penuh `npx tsc --noEmit` (0 error), kepatuhan *Naked Icons*, serta inspeksi tata letak di viewport `375px` (HP) dan `1440px` (Desktop).
