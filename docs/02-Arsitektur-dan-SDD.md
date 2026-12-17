# 02 — System Design Document (SDD) & Arsitektur Teknis Lumo

---

## 1. SPESIFIKASI TECH STACK & INFRASTRUKTUR

| Lapisan Sistem             | Teknologi & Versi                                                 | Peran & Alasan Arsitektural                                                                                                 |
| :------------------------- | :---------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| **Runtime & Bahasa**       | **Node.js 20+ LTS & TypeScript 5.x** (`strict: true`)             | Keamanan tipe statis menyeluruh dari skema database hingga komponen antarmuka.                                              |
| **Framework Full-Stack**   | **Next.js 15+ (App Router) & React 19**                           | Penyatuan _Server Components_, _Server Actions_, dan _API Route Handlers_ dalam satu repositori ringan.                     |
| **Styling & Ikon**         | **Tailwind CSS v4 + Lucide React (`lucide-react`)**               | Token tema dinamis berbasis CSS variables (`:root` & `.dark`) serta ikon vektor bersih (_Naked Icons_).                     |
| **Database & ORM**         | **PostgreSQL (Neon / Supabase Free Tier) + Prisma ORM**           | Penyimpanan cloud terpusat dengan jaminan transaksi atomik (ACID) dan sinkronisasi lintas perangkat.                        |
| **Otentikasi**             | **Auth.js v5 (`next-auth@beta`) — Google OAuth**                  | Sesi login terenkripsi jangka panjang yang dikunci khusus untuk 1 email (`ALLOWED_USER_EMAIL`).                             |
| **Validasi Data**          | **Zod (`zod`)**                                                   | Validasi input _zero-trust_ di sisi server serta validasi skema JSON terstruktur dari Gemini API.                           |
| **Otak AI**                | **Google Gemini API (`@google/genai` — `gemini-2.5-flash`)**      | Latensi rendah untuk _AI Quick Capture_, ditambah _Google Search Grounding_ untuk kurasi _Kabar Pagi_ dan _Rapor Mingguan_. |
| **Penjadwal & Notifikasi** | **External HTTP Cron + Web Push (`web-push`) + Telegram Bot API** | Eksekusi pengingat fleksibel Pagi/Sore/Malam/H-3..H-1/Mingguan tanpa terikat batas jadwal paket gratis Vercel.              |
| **Deployment**             | **Vercel Hobby Tier (Region `sin1` / Singapura)**                 | Latensi rendah untuk akses dari Indonesia (WIB / `Asia/Jakarta`).                                                           |

---

## 2. POLA ARSITEKTUR KOMPONEN (SERVER VS CLIENT SEPARATION)

Untuk menjamin aplikasi terasa instan saat dibuka di HP dan tidak membebani memori browser:

1. **Server Components (`src/app/(dashboard)/**/page.tsx`):\*\*
   - Seluruh halaman utama wajib dirender awal di sisi server.
   - Pengambilan data dari PostgreSQL wajib dijalankan secara **paralel** menggunakan `Promise.all([...])` guna menghilangkan _network waterfall_.
   - Kalkulasi awal (seperti rasio keuangan 80/20, persentase konsistensi habit bulan berjalan, dan rata-rata nilai per mata pelajaran) dihitung di server sebelum dikirim sebagai props serializable ke komponen anak.
2. **Client Components (`*Client.tsx`, `*Drawer.tsx`, `*Modal.tsx`):**
   - Hanya digunakan pada daun pohon komponen yang membutuhkan interaktivitas langsung:
     - `QuickCaptureDrawer.tsx` (input ketik bebas AI, kartu konfirmasi 1-tap, dan numpad manual).
     - `FocusTimerModal.tsx` (penghitung waktu mundur _Mode Fokus Bareng Lumo_ berbasis `setInterval` yang disinkronkan dengan `Date.now()` agar akurat meski layar HP sempat redup).
     - `ThemeToggle.tsx` & `PushNotificationManager.tsx` (akses `localStorage`, `document.documentElement.classList`, dan `navigator.serviceWorker`).
   - Seluruh pemanggilan mutasi ke _Server Actions_ wajib menggunakan hook `useTransition()` agar antarmuka tetap responsif dan menampilkan status pemuatan (_pending state_) yang halus.

---

## 3. HUKUM MANAJEMEN STATE REACT (ANTI-STALE DERIVED STATE)

1. **Larangan Menduplikasi Data Turunan ke `useState`:**
   - Dilarang keras menyalin props dari server atau hasil penyaringan ke dalam `useState` terpisah (misalnya: `const [filteredTasks, setFilteredTasks] = useState(tasks)`). Pola tersebut memicu _stale state_ ketika data server diperbarui lewat `revalidatePath`.
   - **Aturan Wajib:** Simpan hanya kriteria filter aktif di state (misal `selectedSubjectId`, `activeSubTab`, `selectedCategory`), lalu hitung daftar item terfilter langsung di dalam tubuh render atau bungkus dengan `useMemo`.
2. **Sinkronisasi Pasca-Mutasi:**
   - Setiap _Server Action_ memanggil `revalidatePath()` pada seluruh rute terkait, sementara komponen klien memanggil `router.refresh()` bila dibutuhkan untuk memperbarui tampilan tanpa memuat ulang seluruh halaman.

---

## 4. ARSITEKTUR INTEGRASI AI, PENJADWAL FLEKSIBEL & NOTIFIKASI

### A. Alur Kerja _AI Quick Capture_ (`parseQuickCaptureAction` $\rightarrow$ `commitQuickCaptureAction`)

1. Pengguna mengetik teks natural di `QuickCaptureDrawer` (contoh: _"beli nasi goreng 15rb ewallet, besok ada UH fisika, sama udah belajar 30 menit"_).
2. Server mengambil daftar ringkas `Subject` dan `Habit` aktif milik pengguna sebagai kamus konteks, lalu mengirimkannya bersama teks pengguna ke `gemini-2.5-flash` dengan konfigurasi `responseMimeType: "application/json"`.
3. Gemini mengembalikan objek JSON terstruktur yang mengelompokkan item ke dalam 3 array:
   - `transactions`: `{ type, amount, walletType, category, note }`
   - `tasks`: `{ title, subjectName, taskType, dueDateIso, notes, escalateH3 }`
   - `habitLogs`: `{ habitTitle, incrementBy, markComplete }`
4. Server memvalidasi output JSON tersebut menggunakan skema **Zod** sebelum mengirimkannya ke UI.
5. UI menampilkan **Kartu Konfirmasi 1-Tap** (pengguna dapat mengedit nominal/tanggal/judul atau menghapus draf yang keliru).
6. Saat pengguna menekan **`Konfirmasi & Simpan Semua`**, server menjalankan `commitQuickCaptureAction` dalam satu `prisma.$transaction` atomik.

### B. Mesin Penjadwal Fleksibel (`/api/cron/dispatch`)

- Karena jadwal pengingat (Pagi, Sore, Malam, Rapor Mingguan) dapat diubah jamnya secara dinamis oleh pengguna melalui halaman **Pengaturan**, penjadwalan tidak bergantung pada jadwal statis `vercel.json`.
- Sebuah _Cron Trigger_ eksternal gratis (GitHub Actions atau `cron-job.org`) memanggil `GET /api/cron/dispatch` setiap **15 menit** dengan header `Authorization: Bearer <CRON_SECRET>`.
- Pada setiap eksekusi, server membaca waktu saat ini dalam zona waktu **`Asia/Jakarta` (WIB)** dan memeriksa:
  1. **Slot Notifikasi Terjadwal (`NotificationSchedule`):** Jika slot aktif (`isEnabled === true`), jam saat ini sudah melewati atau berada dalam jendela 20 menit setelah `timeWib`, dan `lastTriggeredKey` belum mencatat kunci hari/minggu berjalan (`YYYY-MM-DD` atau `YYYY-Www`), maka sistem mengeksekusi tugas slot tersebut dan memperbarui `lastTriggeredKey` secara atomik (mencegah pengiriman ganda/_idempotent_).
  2. **Sapuan Pengingat Tugas Bertingkat (`H-3`, `H-2`, `H-1`):** Mengecek seluruh tugas belum selesai yang jatuh tempo 1, 2, atau 3 hari lagi. Untuk tugas `ULANGAN_UJIAN`, `TUGAS_KELOMPOK`, atau tugas dengan `escalateH3 === true`, pengingat dikirim pada H-3, H-2, dan H-1. Untuk tugas lain, pengingat dikirim pada H-1. Tabel `TaskReminderLog` menjamin setiap tingkat pengingat hanya terkirim maksimal 1 kali per tugas.

### C. Pengiriman Dual-Channel (Web Push + Bot Telegram)

- Setiap pengingat dan penerbitan briefing/rapor dikirim melalui fungsi orkestrator `dispatchNotification({ title, body, linkUrl })`:
  1. Menyimpan catatan ke tabel `NotificationHistory` (untuk lonceng notifikasi di dalam aplikasi).
  2. Mengirim _Web Push Notification_ ke seluruh perangkat terdaftar di `PushSubscription` (otomatis menghapus endpoint yang kedaluwarsa/`410 Gone`).
  3. Mengirim pesan terformat Markdown ke `TELEGRAM_CHAT_ID` via Telegram Bot API (`https://api.telegram.org/bot<TOKEN>/sendMessage`) apabila fitur Telegram diaktifkan di Pengaturan. Kegagalan jaringan pada salah satu kanal tidak boleh menggagalkan kanal lainnya (`Promise.allSettled`).

---

## 5. STRUKTUR CACHING & PROTOKOL PWA SERVICE WORKER (`public/sw.js`)

- **Manifest (`public/manifest.json`):** Dikonfigurasi dengan `display: "standalone"`, `start_url: "/"`, warna latar `#F4EDE2`, warna tema `#D86A4C`, serta _App Shortcuts_ menuju `/?capture=ai` (_Tanya AI Cepat_) dan `/?capture=manual` (_Catat Manual_).
- **Strategi Cache:**
  - Navigasi HTML & permintaan data dinamis: **Network-First** (selalu mengambil data terbaru dari server; hanya jatuh ke cache jika offline).
  - Aset statis (`/_next/static/*`, ikon, SVG): **Cache-First**.
- **Hukum Rotasi `CACHE_NAME`:**
  - Di baris pertama `public/sw.js`, wajib didefinisikan `const CACHE_NAME = "lumo-v1";`.
  - Setiap kali terjadi pembaruan kode UI, CSS, atau komponen, nomor versi `CACHE_NAME` **wajib dinaikkan** (`lumo-v2`, `lumo-v3`, dst.) sehingga event `activate` otomatis membersihkan cache lama di perangkat pengguna.
