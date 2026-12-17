# 05 — Spesifikasi API, Kontrak Server Actions & Arsitektur Keamanan Lumo

---

## 1. KONTRAK RETURN SERAGAM (`ActionResponse<T>`)

Seluruh *Server Actions* di direktori `src/server/actions/` **wajib** mengembalikan struktur respons seragam berikut agar komponen klien dapat menangani pesan sukses, galat validasi per kolom, dan galat sistem secara konsisten:

```typescript
// src/types/actions.ts
export type ActionResponse<T = void> = {
  success: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
};
```

---

## 2. KONFIGURASI ENVIRONMENT & ARSITEKTUR KEAMANAN ZERO-TRUST

### A. Daftar Variabel Lingkungan Wajib (`.env.example`)
```env
# Database PostgreSQL (Neon / Supabase)
DATABASE_URL="postgresql://user:password@host:5432/lumo_db?sslmode=require"

# Auth.js v5 (Google OAuth + Single-Email Whitelist)
AUTH_SECRET="generate-with-openssl-rand-base64-32"
AUTH_GOOGLE_ID="your-google-oauth-client-id"
AUTH_GOOGLE_SECRET="your-google-oauth-client-secret"
ALLOWED_USER_EMAIL="fauzan.email@gmail.com"

# Google Gemini API
GEMINI_API_KEY="your-gemini-api-key"

# Cron Security Token
CRON_SECRET="generate-random-64-char-hex-secret"

# Web Push VAPID Keys (generate via: npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY="your-vapid-public-key"
VAPID_PRIVATE_KEY="your-vapid-private-key"
VAPID_SUBJECT="mailto:fauzan.email@gmail.com"

# Telegram Bot API (Opsional, diaktifkan lewat Pengaturan)
TELEGRAM_BOT_TOKEN="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
```

### B. Guard Otorisasi Utama (`requireOwnerSession`)
1. Pada callback `signIn` milik **Auth.js (`src/lib/auth.ts`)**:
   * Tolak seluruh upaya login apabila `!user.email` atau `user.email.toLowerCase() !== process.env.ALLOWED_USER_EMAIL?.toLowerCase()`.
2. Pada baris pertama **setiap Server Action** dan **protected API Route**:
   * Panggil fungsi `await requireOwnerSession()`. Jika sesi tidak valid atau email tidak cocok, langsung lempar galat terstruktur `{ success: false, message: "Akses ditolak: Sesi tidak sah." }` sebelum menjalankan validasi maupun query database.
3. Pada Endpoint Penjadwal (`/api/cron/dispatch`):
   * Wajib memverifikasi header `Authorization: Bearer <CRON_SECRET>` menggunakan `crypto.timingSafeEqual` untuk mencegah *timing attack*. Tolak seluruh permintaan tanpa token yang cocok dengan status `401 Unauthorized`.

---

## 3. SKEMA VALIDASI INPUT ZOD (`src/lib/validations/`)

Setiap payload dari formulir klien maupun output JSON terstruktur dari Gemini API **wajib** diparsing melalui skema **Zod** berikut sebelum menyentuh Prisma:

1. **`quickCapture.schema.ts`:**
   * `rawInputSchema`: `z.object({ text: z.string().trim().min(2, "Ketik minimal 2 karakter").max(1000, "Teks maksimal 1000 karakter") })`
   * `quickCaptureCommitSchema`:
     * `transactions`: array objek `{ type: z.enum(["EXPENSE", "INCOME", "TRANSFER"]), amount: z.number().int().positive().max(100_000_000), category: z.string().min(1).max(40), note: z.string().max(140).optional(), fromWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional(), toWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional() }`
     * `tasks`: array objek `{ title: z.string().trim().min(1).max(140), subjectId: z.string().cuid().optional().nullable(), taskType: z.enum(["PR_BIASA", "TUGAS_SENDIRI", "TUGAS_KELOMPOK", "ULANGAN_UJIAN"]), dueDate: z.string().datetime(), notes: z.string().max(500).optional().nullable(), escalateH3: z.boolean().default(false) }`
     * `habitUpdates`: array objek `{ habitId: z.string().cuid(), incrementBy: z.number().int().min(1).max(50).optional(), markComplete: z.boolean().optional() }`
2. **`task.schema.ts`:**
   * `upsertTaskSchema`: `id` (optional cuid), `title` (`min(1).max(140)`), `notes` (`max(1000).optional().nullable()`), `taskType` (enum `TaskType`), `dueDate` (`z.coerce.date()`), `subjectId` (`z.string().cuid().optional().nullable()`), `isPinned` (`z.boolean().default(false)`), `escalateH3` (`z.boolean().default(false)`).
   * `upsertScheduleSchema`: `id` (optional cuid), `dayOfWeek` (`z.number().int().min(1).max(7)`), `startTime` (`z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/)`), `endTime` (`z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/)`), `title` (`min(1).max(80)`), `activityType` (enum `ScheduleType`), `location` (`max(60).optional().nullable()`), `subjectId` (`z.string().cuid().optional().nullable()`).
   * `upsertGradeSchema`: `id` (optional cuid), `subjectId` (`z.string().cuid()`), `category` (enum `GradeCategory`), `score` (`z.number().min(0).max(100)`), `title` (`max(100).optional().nullable()`), `recordedAt` (`z.coerce.date().optional()`).
   * `upsertSubjectSchema`: `id` (optional cuid), `name` (`z.string().trim().min(1).max(50)`), `colorTag` (`z.string().regex(/^#[0-9A-Fa-f]{6}$/)`), `targetGrade` (`z.number().min(0).max(100).optional().nullable()`).
3. **`habit.schema.ts`:**
   * `upsertHabitSchema`: `id` (optional cuid), `title` (`min(1).max(80)`), `description` (`max(200).optional().nullable()`), `habitType` (enum `HabitType`), `targetCount` (`z.number().int().min(1).max(100).default(1)`), `unitLabel` (`max(20).optional().nullable()`), `timeOfDay` (enum `HabitTimeOfDay`).
   * `stepHabitSchema`: `habitId` (`z.string().cuid()`), `dateKey` (`z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`), `action` (`z.enum(["TOGGLE", "INCREMENT", "DECREMENT"])`).
   * `completeFocusSchema`: `durationMinutes` (`z.number().int().min(5).max(180)`), `completedMinutes` (`z.number().int().min(1).max(180)`), `taskId` (`z.string().cuid().optional().nullable()`), `habitId` (`z.string().cuid().optional().nullable()`), `startedAt` (`z.string().datetime()`).
4. **`finance.schema.ts`:**
   * `upsertTransactionSchema`: `id` (optional cuid), `type` (enum `TransactionType`), `amount` (`z.number().int().positive("Nominal harus lebih dari 0").max(100_000_000)`), `category` (`z.string().trim().min(1).max(40)`), `note` (`z.string().max(140).optional().nullable()`), `fromWalletType` (enum `WalletType` optional), `toWalletType` (enum `WalletType` optional), `occurredAt` (`z.coerce.date().optional()`).
   * Wajib dilengkapi `.superRefine()` untuk menjamin:
     * Jika `type === "EXPENSE"`: `fromWalletType` wajib diisi (`CASH` atau `EWALLET`).
     * Jika `type === "INCOME"`: `toWalletType` wajib diisi (`CASH` atau `EWALLET`).
     * Jika `type === "TRANSFER"`: `fromWalletType` dan `toWalletType` wajib diisi dan `fromWalletType !== toWalletType`.
5. **`settings.schema.ts`:**
   * `updateProfileSchema`: `name` (`min(1).max(40)`), `kkmDefault` (`min(0).max(100)`), `expenseLimitPct` (`int().min(10).max(95)`), `savingsTargetPct` (`int().min(5).max(90)` — wajib `expenseLimitPct + savingsTargetPct === 100`), `telegramChatId` (`max(40).optional().nullable()`), `telegramEnabled` (`boolean`), `pushEnabled` (`boolean`), `themePreference` (`z.enum(["light", "dark", "system"])`).
   * `updateScheduleSlotSchema`: `slotType` (enum `ScheduleSlotType`), `timeWib` (`z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/)`), `dayOfWeek` (`z.number().int().min(1).max(7).optional().nullable()`), `isEnabled` (`z.boolean()`).

---

## 4. DAFTAR LENGKAP SERVER ACTIONS & REVALIDASI PATH

### A. Modul Quick Capture (`src/server/actions/quick-capture.actions.ts`)
| Nama Action | Logika Eksekusi & ACID | `revalidatePath` Wajib |
| :--- | :--- | :--- |
| `parseQuickCaptureAction(input)` | Validasi sesi + Zod $\rightarrow$ ambil kamus `Subject` & `Habit` aktif $\rightarrow$ panggil `gemini-2.5-flash` (`responseMimeType: "application/json"`) $\rightarrow$ validasi hasil JSON dengan Zod $\rightarrow$ kembalikan draf siap konfirmasi (tanpa menulis ke DB). | Tidak ada (read/parse only) |
| `commitQuickCaptureAction(payload)` | Validasi sesi + Zod $\rightarrow$ jalankan **1 `prisma.$transaction`** untuk menyimpan seluruh `FinanceTransaction` (update saldo `Wallet`), `Task` baru (set `escalateH3: true` otomatis jika `ULANGAN_UJIAN` / `TUGAS_KELOMPOK`), serta update `HabitLog` hari ini + akumulasi XP `UserProfile`. | `"/"`, `"/tugas"`, `"/habit"`, `"/keuangan"` |

### B. Modul Akademik (`src/server/actions/academic.actions.ts`)
| Nama Action | Logika Eksekusi & ACID | `revalidatePath` Wajib |
| :--- | :--- | :--- |
| `upsertTaskAction(input)` | Validasi sesi + Zod $\rightarrow$ buat atau perbarui `Task`. Jika `taskType` adalah `ULANGAN_UJIAN` atau `TUGAS_KELOMPOK`, paksa `escalateH3 = true`. | `"/"`, `"/tugas"` |
| `toggleTaskCompleteAction(taskId)` | Validasi sesi $\rightarrow$ dalam **`$transaction`**, balikkan `isCompleted`. Jika `false -> true`: berikan `+15 XP` (`+25 XP` untuk `ULANGAN_UJIAN`), simpan di `task.xpAwarded`, tambah `UserProfile.totalXp`. Jika `true -> false`: tarik `task.xpAwarded` secara simetris. | `"/"`, `"/tugas"` |
| `toggleTaskPinAction(taskId)` | Validasi sesi $\rightarrow$ toggle boolean `task.isPinned`. | `"/"`, `"/tugas"` |
| `deleteTaskAction(taskId)` | Validasi sesi $\rightarrow$ dalam **`$transaction`**, jika `task.isCompleted` bernilai `true` dan `xpAwarded > 0`, tarik XP dari `UserProfile` terlebih dahulu sebelum menghapus tugas. | `"/"`, `"/tugas"` |
| `upsertSubjectAction(input)` / `deleteSubjectAction(id)` | Validasi sesi + Zod $\rightarrow$ kelola mata pelajaran dan `targetGrade` opsional. | `"/"`, `"/tugas"`, `"/pengaturan"` |
| `upsertWeeklyScheduleAction(input)` / `deleteWeeklyScheduleAction(id)` | Validasi sesi + Zod $\rightarrow$ kelola slot jadwal pelajaran/les/ekskul Senin–Minggu. | `"/"`, `"/tugas"`, `"/pengaturan"` |
| `createGradeAction(input)` / `updateGradeAction(input)` / `deleteGradeAction(id)` | Validasi sesi + Zod $\rightarrow$ simpan, ubah, atau hapus catatan nilai `GradeRecord` (`0–100`). | `"/"`, `"/tugas"` |

### C. Modul Habit & Fokus (`src/server/actions/habit.actions.ts`)
| Nama Action | Logika Eksekusi & ACID | `revalidatePath` Wajib |
| :--- | :--- | :--- |
| `createHabitAction(input)` / `updateHabitAction(input)` / `deleteHabitAction(id)` | Validasi sesi + Zod $\rightarrow$ buat, perbarui, atau nonaktifkan (`isActive: false`) habit. | `"/"`, `"/habit"` |
| `stepHabitLogAction(input)` | Validasi sesi + Zod $\rightarrow$ dalam **`$transaction`**, upsert `HabitLog` pada `(habitId, dateKey)`. Hitung `currentCount` baru (`TOGGLE`, `INCREMENT`, atau `DECREMENT` min `0`). Jika melewati ambang `targetCount` menjadi selesai: beri `+10 XP`. Jika turun di bawah `targetCount` dari status selesai: tarik `xpAwarded` secara simetris. | `"/"`, `"/habit"` |
| `completeFocusSessionAction(input)` | Validasi sesi + Zod $\rightarrow$ dalam **`$transaction`**, simpan `FocusSession` (`status: COMPLETED`, `xpAwarded: 20`), tambah `+20 XP` ke `UserProfile`, dan jika `habitId` tertaut belum selesai hari ini, tandai selesai serta berikan `+10 XP` habitnya. | `"/"`, `"/habit"`, `"/tugas"` |

### D. Modul Keuangan (`src/server/actions/finance.actions.ts`)
| Nama Action | Logika Eksekusi & ACID | `revalidatePath` Wajib |
| :--- | :--- | :--- |
| `createTransactionAction(input)` | Validasi sesi + Zod $\rightarrow$ dalam **`$transaction`**, buat `FinanceTransaction` dan mutasikan `Wallet.balance` (`EXPENSE`, `INCOME`, atau `TRANSFER`). | `"/"`, `"/keuangan"` |
| `updateTransactionAction(input)` | Validasi sesi + Zod $\rightarrow$ dalam **`$transaction`**, ambil transaksi lama, **balikkan dampak saldo kantong lama**, perbarui record transaksi, lalu **terapkan dampak saldo kantong baru**. | `"/"`, `"/keuangan"` |
| `deleteTransactionAction(id)` | Validasi sesi $\rightarrow$ dalam **`$transaction`**, baca transaksi, kembalikan saldo kantong yang terpengaruh, lalu hapus baris transaksi. | `"/"`, `"/keuangan"` |

### E. Modul Kabar AI, Rapor & Pengaturan (`src/server/actions/system.actions.ts`)
| Nama Action | Logika Eksekusi | `revalidatePath` Wajib |
| :--- | :--- | :--- |
| `triggerManualBriefingAction()` | Validasi sesi $\rightarrow$ panggil orkestrator Gemini Search Grounding untuk topik berita aktif + ringkasan tugas hari ini $\rightarrow$ upsert `DailyBriefing` untuk `dateKey` hari ini. | `"/"`, `"/kabar"` |
| `markBriefingReadAction(id)` / `markWeeklyReportReadAction(id)` | Validasi sesi $\rightarrow$ ubah `isRead: true` pada `DailyBriefing` atau `WeeklyReport`. | `"/"`, `"/kabar"`, `"/rapor"` |
| `updateProfileSettingsAction(input)` | Validasi sesi + Zod $\rightarrow$ perbarui `UserProfile` (nama, KKM, rasio 80/20, Telegram Chat ID, tema). | `"/"`, `"/keuangan"`, `"/tugas"`, `"/pengaturan"` |
| `updateNotificationScheduleAction(input)` | Validasi sesi + Zod $\rightarrow$ perbarui jam WIB, hari mingguan, dan status aktif pada `NotificationSchedule`. | `"/pengaturan"` |
| `upsertNewsTopicAction(input)` / `deleteNewsTopicAction(id)` | Validasi sesi + Zod $\rightarrow$ kelola daftar topik berita pagi. | `"/kabar"`, `"/pengaturan"` |
| `sendTestTelegramAction()` | Validasi sesi $\rightarrow$ kirim pesan uji coba dari maskot Lumo ke `telegramChatId` untuk memastikan koneksi bot berhasil. | `"/pengaturan"` |

---

## 5. KONTRAK API ROUTE HANDLERS

1. **`GET /api/cron/dispatch`** (`src/app/api/cron/dispatch/route.ts`):
   * **Header Wajib:** `Authorization: Bearer <CRON_SECRET>`
   * **Alur Eksekusi Idempoten:**
     1. Evaluasi waktu sekarang dalam zona `Asia/Jakarta` (`WIB`).
     2. Cek 4 slot `NotificationSchedule` (`MORNING_BRIEFING`, `AFTERNOON_CHECKIN`, `EVENING_HABIT`, `WEEKLY_WRAP`):
        * `MORNING_BRIEFING`: Panggil Gemini API untuk merangkum berita sesuai `NewsTopic` aktif + sorotan tugas hari ini $\rightarrow$ simpan ke `DailyBriefing` $\rightarrow$ kirim notifikasi via Web Push + Telegram.
        * `AFTERNOON_CHECKIN`: Hitung jumlah tugas belum selesai & cek apakah ada transaksi tercatat hari ini $\rightarrow$ rakit pesan hangat Lumo menanyakan PR baru atau jajan yang belum dicatat $\rightarrow$ kirim notifikasi.
        * `EVENING_HABIT`: Cek habit harian yang belum selesai $\rightarrow$ jika masih ada yang tersisa, kirim pengingat santai Lumo; jika semua sudah beres, kirim apresiasi singkat.
        * `WEEKLY_WRAP`: Kumpulkan metrik 7 hari terakhir (tugas, konsistensi habit, keuangan 80/20, nilai baru) $\rightarrow$ panggil Gemini API dengan persona **Lumo (Teman Jujur + Pembimbing)** $\rightarrow$ simpan ke `WeeklyReport` $\rightarrow$ kirim notifikasi.
     3. Jalankan sapuan **Pengingat Tugas Bertingkat (`H-3`, `H-2`, `H-1`)** dan catat ke `TaskReminderLog` agar tidak pernah mengirim duplikat.
   * **Respons:** `200 OK` dengan JSON `{ success: true, executedSlots: string[], taskRemindersSent: number }`.
2. **`POST /api/push/subscribe` & `DELETE /api/push/subscribe`** (`src/app/api/push/subscribe/route.ts`):
   * Validasi sesi pemilik (`requireOwnerSession`) + validasi payload subscription (`endpoint`, `keys.p256dh`, `keys.auth`) via Zod $\rightarrow$ simpan atau hapus perangkat dari tabel `PushSubscription`.
