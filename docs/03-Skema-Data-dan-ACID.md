# 03 — Skema Database (Prisma) & Hukum Transaksi Atomik (ACID)

---

## 1. KODE LENGKAP `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==========================================
// ENUMS DOMAIN LUMO OS
// ==========================================

enum ScheduleType {
  LESSON          // Pelajaran Sekolah
  EXTRACURRICULAR // Ekstrakurikuler / Organisasi
  TUTORING        // Les / Bimbingan Belajar
  OTHER           // Rutinitas Lainnya
}

enum TaskType {
  PR_BIASA
  TUGAS_SENDIRI
  TUGAS_KELOMPOK
  ULANGAN_UJIAN
}

enum GradeCategory {
  LATIHAN
  UH
  UTS
  UAS
}

enum HabitType {
  BOOLEAN // Checklist Ya / Tidak
  COUNTER // Target Angka (misal 6 gelas)
}

enum HabitTimeOfDay {
  ANYTIME
  MORNING
  EVENING
}

enum FocusStatus {
  COMPLETED
  CANCELLED
}

enum WalletType {
  CASH    // Dompet Tunai
  EWALLET // E-Wallet / QRIS
  SAVINGS // Kantong Tabungan
}

enum TransactionType {
  EXPENSE  // Pengeluaran
  INCOME   // Pemasukan
  TRANSFER // Transfer Antar-Kantong
}

enum ScheduleSlotType {
  MORNING_BRIEFING  // Default 06:00 WIB
  AFTERNOON_CHECKIN // Default 16:30 WIB
  EVENING_HABIT     // Default 20:30 WIB
  WEEKLY_WRAP       // Default Minggu 19:30 WIB
}

// ==========================================
// MODEL ENTITAS UTAMA
// ==========================================

model UserProfile {
  id               String   @id @default("fauzan-primary")
  email            String   @unique
  name             String   @default("Fauzan")
  totalXp          Int      @default(0)
  level            Int      @default(1)
  kkmDefault       Float    @default(75)
  expenseLimitPct  Int      @default(80) // Batas jajan 80%
  savingsTargetPct Int      @default(20) // Target tabungan 20%
  telegramChatId   String?
  telegramEnabled  Boolean  @default(false)
  pushEnabled      Boolean  @default(true)
  themePreference  String   @default("system") // "light" | "dark" | "system"
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}

model PushSubscription {
  id        String   @id @default(cuid())
  endpoint  String   @unique
  p256dh    String
  auth      String
  userAgent String?
  createdAt DateTime @default(now())
}

// ==========================================
// MODUL AKADEMIK: MAPEL, JADWAL, TUGAS & NILAI
// ==========================================

model Subject {
  id          String           @id @default(cuid())
  name        String           @unique
  colorTag    String           @default("#D86A4C")
  targetGrade Float?           // Opsional sampai jurusan PTN ditentukan
  createdAt   DateTime         @default(now())
  updatedAt   DateTime         @updatedAt
  schedules   WeeklySchedule[]
  tasks       Task[]
  grades      GradeRecord[]
}

model WeeklySchedule {
  id           String       @id @default(cuid())
  dayOfWeek    Int          // 1 = Senin ... 7 = Minggu
  startTime    String       // Format "HH:mm", misal "07:15"
  endTime      String       // Format "HH:mm", misal "08:45"
  title        String       // Nama mapel atau kegiatan les/ekskul
  activityType ScheduleType @default(LESSON)
  location     String?
  isActive     Boolean      @default(true)
  subjectId    String?
  subject      Subject?     @relation(fields: [subjectId], references: [id], onDelete: SetNull)
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  @@index([dayOfWeek, startTime])
}

model Task {
  id          String            @id @default(cuid())
  title       String
  notes       String?
  taskType    TaskType          @default(PR_BIASA)
  dueDate     DateTime
  isPinned    Boolean           @default(false)
  isCompleted Boolean           @default(false)
  completedAt DateTime?
  escalateH3  Boolean           @default(false) // True otomatis untuk Ulangan/Kelompok atau opsi manual
  xpAwarded   Int               @default(0)
  subjectId   String?
  subject     Subject?          @relation(fields: [subjectId], references: [id], onDelete: SetNull)
  reminders   TaskReminderLog[]
  focusLogs   FocusSession[]
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt

  @@index([isCompleted, dueDate])
  @@index([subjectId])
}

model TaskReminderLog {
  id          String   @id @default(cuid())
  taskId      String
  task        Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  daysBefore  Int      // 3, 2, atau 1
  sentDateKey String   // "YYYY-MM-DD" WIB
  sentAt      DateTime @default(now())

  @@unique([taskId, daysBefore])
}

model GradeRecord {
  id         String        @id @default(cuid())
  subjectId  String
  subject    Subject       @relation(fields: [subjectId], references: [id], onDelete: Cascade)
  category   GradeCategory @default(UH)
  score      Float         // Rentang 0 - 100
  title      String?       // Misal "Bab 4 Termokimia"
  recordedAt DateTime      @default(now())
  createdAt  DateTime      @default(now())
  updatedAt  DateTime      @updatedAt

  @@index([subjectId, recordedAt])
}

// ==========================================
// MODUL KEBIASAAN (HABIT) & MODE FOKUS
// ==========================================

model Habit {
  id          String         @id @default(cuid())
  title       String
  description String?
  habitType   HabitType      @default(BOOLEAN)
  targetCount Int            @default(1)
  unitLabel   String?        // Contoh: "gelas", "menit"
  timeOfDay   HabitTimeOfDay @default(ANYTIME)
  isActive    Boolean        @default(true)
  sortOrder   Int            @default(0)
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
  logs        HabitLog[]
  focusLogs   FocusSession[]
}

model HabitLog {
  id           String   @id @default(cuid())
  habitId      String
  habit        Habit    @relation(fields: [habitId], references: [id], onDelete: Cascade)
  dateKey      String   // Format "YYYY-MM-DD" zona waktu WIB
  currentCount Int      @default(0)
  isCompleted  Boolean  @default(false)
  xpAwarded    Int      @default(0)
  shieldUsed   Boolean  @default(false)
  updatedAt    DateTime @updatedAt

  @@unique([habitId, dateKey])
  @@index([dateKey])
}

model FocusSession {
  id               String      @id @default(cuid())
  durationMinutes  Int
  completedMinutes Int
  status           FocusStatus @default(COMPLETED)
  xpAwarded        Int         @default(0)
  taskId           String?
  task             Task?       @relation(fields: [taskId], references: [id], onDelete: SetNull)
  habitId          String?
  habit            Habit?      @relation(fields: [habitId], references: [id], onDelete: SetNull)
  startedAt        DateTime
  endedAt          DateTime?

  @@index([startedAt])
}

// ==========================================
// MODUL KEUANGAN MULTI-KANTONG (80/20)
// ==========================================

model Wallet {
  id           String               @id @default(cuid())
  type         WalletType           @unique
  name         String
  balance      Int                  @default(0) // Dalam satuan Rupiah bulat
  updatedAt    DateTime             @updatedAt
  outgoingTxns FinanceTransaction[] @relation("OutgoingWallet")
  incomingTxns FinanceTransaction[] @relation("IncomingWallet")
}

model FinanceTransaction {
  id           String          @id @default(cuid())
  type         TransactionType
  amount       Int             // Selalu bilangan bulat positif (> 0)
  category     String          // Makanan/Jajan, Transport, Sekolah, Hiburan, Uang Saku, Tabungan, Lainnya
  note         String?
  fromWalletId String?
  fromWallet   Wallet?         @relation("OutgoingWallet", fields: [fromWalletId], references: [id], onDelete: Restrict)
  toWalletId   String?
  toWallet     Wallet?         @relation("IncomingWallet", fields: [toWalletId], references: [id], onDelete: Restrict)
  occurredAt   DateTime        @default(now())
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  @@index([occurredAt])
  @@index([type, occurredAt])
}

// ==========================================
// MODUL KABAR AI, RAPOR MINGGUAN & PENJADWAL
// ==========================================

model NewsTopic {
  id        String  @id @default(cuid())
  name      String  @unique
  keywords  String
  isActive  Boolean @default(true)
  sortOrder Int     @default(0)
}

model DailyBriefing {
  id            String   @id @default(cuid())
  dateKey       String   @unique // "YYYY-MM-DD" WIB
  lumoSummary   String
  taskHighlight String
  items         Json     // Array objek berita terkurasi + lumoTake
  isRead        Boolean  @default(false)
  createdAt     DateTime @default(now())
}

model WeeklyReport {
  id               String   @id @default(cuid())
  weekKey          String   @unique // Format ISO Week "YYYY-Www"
  startDate        DateTime
  endDate          DateTime
  metricsSnapshot  Json
  narrativeReview  String   // Evaluasi jujur kelebihan + kekurangan dalam 1 narasi hangat
  actionableAdvice String   // 1-2 nasihat praktis pembimbing untuk minggu depan
  isRead           Boolean  @default(false)
  createdAt        DateTime @default(now())
}

model NotificationSchedule {
  id               String           @id @default(cuid())
  slotType         ScheduleSlotType @unique
  label            String
  timeWib          String           // Format "HH:mm", misal "06:00"
  dayOfWeek        Int?             // Khusus WEEKLY_WRAP (1..7, default 7=Minggu)
  isEnabled        Boolean          @default(true)
  lastTriggeredKey String?          // Kunci idempotensi ("YYYY-MM-DD" atau "YYYY-Www")
  updatedAt        DateTime         @updatedAt
}

model NotificationHistory {
  id        String   @id @default(cuid())
  title     String
  body      String
  channel   String   // "BRIEFING" | "TASK_REMINDER" | "CHECKIN" | "HABIT" | "WEEKLY_WRAP"
  linkUrl   String?
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([createdAt])
}
```

---

## 2. HUKUM MUTLAK TRANSAKSI ATOMIK (`prisma.$transaction`) & SYMMETRICAL ROLLBACK

Seluruh operasi tulis yang memengaruhi saldo uang, skor XP Lumo, atau status penyelesaian tugas/habit **wajib** dibungkus dalam satu `prisma.$transaction(async (tx) => { ... })`.

### A. Aturan Saldo Keuangan & Edit/Hapus Simetris
1. **Pembuatan Transaksi (`createTransactionAction`):**
   * `EXPENSE`: `fromWalletId` wajib terisi (`CASH` atau `EWALLET`). Kurangi `wallet.balance` sebesar `amount`.
   * `INCOME`: `toWalletId` wajib terisi (`CASH` atau `EWALLET`). Tambah `wallet.balance` sebesar `amount`.
   * `TRANSFER`: `fromWalletId` dan `toWalletId` wajib terisi dan berbeda. Kurangi `fromWallet.balance` sebesar `amount` DAN tambah `toWallet.balance` sebesar `amount` secara bersamaan.
2. **Pengeditan Transaksi (`updateTransactionAction`):**
   * Di dalam satu `$transaction`, sistem **membalikkan efek transaksi lama terlebih dahulu** (mengembalikan saldo lama ke kantong asal/tujuan lama), memperbarui baris `FinanceTransaction`, lalu **menerapkan efek transaksi baru** ke kantong baru.
3. **Penghapusan Transaksi (`deleteTransactionAction`):**
   * Di dalam satu `$transaction`, sistem mengembalikan saldo kantong yang terpengaruh (`+amount` untuk `EXPENSE`, `-amount` untuk `INCOME`, serta balikkan keduanya untuk `TRANSFER`) sebelum menghapus baris transaksi.

### B. Formula XP Lumo & *Strict Symmetrical Rollback*
* **Rumus Level Lumo:**
  $$\text{Level} = \lfloor \sqrt{\text{totalXp} / 50} \rfloor + 1$$
  *(Contoh: `0–49 XP` = Lv. 1; `50–199 XP` = Lv. 2; `200–449 XP` = Lv. 3 — progres terasa nyata di awal tanpa angka jutaan yang inflasi).*
* **Aturan Pemberian & Penarikan XP:**
  * **Menyelesaikan Tugas (`isCompleted: false -> true`):** Berikan `+15 XP` (atau `+25 XP` jika bertipe `ULANGAN_UJIAN`), simpan nilai tersebut di kolom `task.xpAwarded`, dan tambahkan ke `UserProfile.totalXp`.
  * **Membatalkan Selesai Tugas (`isCompleted: true -> false`):** Baca `task.xpAwarded`, kurangi `UserProfile.totalXp` sebesar angka tersebut (`Math.max(0, totalXp - xpAwarded)`), reset `task.xpAwarded = 0`, dan hitung ulang `UserProfile.level`.
  * **Mencentang / Stepper Habit (`HabitLog`):**
    * Saat `currentCount >= habit.targetCount` dan `isCompleted` berubah dari `false` menjadi `true`: berikan `+10 XP`, simpan di `habitLog.xpAwarded = 10`, dan tambahkan ke `UserProfile.totalXp`.
    * Saat pengguna menurunkan stepper (`[-]`) atau membatalkan centang sehingga `currentCount < habit.targetCount` dan `isCompleted` berubah dari `true` menjadi `false`: tarik kembali `habitLog.xpAwarded` dari `UserProfile.totalXp` dan reset `habitLog.xpAwarded = 0`.
  * **Menyelesaikan Mode Fokus (`FocusSession`):** Memberikan `+20 XP` saat sesi selesai penuh (`COMPLETED`) serta otomatis menyelesaikan `HabitLog` hari ini jika ditautkan ke habit aktif (memberikan XP habit secara simetris bila habit tersebut belum selesai).
* **Eksekusi Borongan *AI Quick Capture* (`commitQuickCaptureAction`):**
  * Menyimpan seluruh daftar draf (Transaksi Keuangan + Tugas Baru + Update HabitLog) serta total XP terkait di dalam **satu** `prisma.$transaction`. Jika salah satu validasi gagal, seluruh paket dibatalkan (*atomic all-or-nothing*).
