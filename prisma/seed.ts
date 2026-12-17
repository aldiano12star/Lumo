import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, ScheduleSlotType, WalletType } from "@prisma/client";
import { Pool } from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL must be set to run seed");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const ownerEmail = (process.env.ALLOWED_USER_EMAIL || "fauzan@example.com")
    .trim()
    .toLowerCase();

  // 1. UserProfile (Owner)
  await prisma.userProfile.upsert({
    where: { id: "fauzan-primary" },
    update: {
      email: ownerEmail,
    },
    create: {
      id: "fauzan-primary",
      email: ownerEmail,
      name: "Fauzan",
      totalXp: 0,
      level: 1,
      kkmDefault: 75,
      expenseLimitPct: 80,
      savingsTargetPct: 20,
    },
  });

  // 2. 3 Wallets (CASH, EWALLET, SAVINGS)
  const wallets: Array<{ type: WalletType; name: string }> = [
    { type: WalletType.CASH, name: "Dompet Tunai" },
    { type: WalletType.EWALLET, name: "E-Wallet / QRIS" },
    { type: WalletType.SAVINGS, name: "Kantong Tabungan" },
  ];

  for (const wallet of wallets) {
    await prisma.wallet.upsert({
      where: { type: wallet.type },
      update: { name: wallet.name },
      create: {
        type: wallet.type,
        name: wallet.name,
        balance: 0,
      },
    });
  }

  // 3. 6 Core Subjects
  const subjects = [
    { name: "Matematika", colorTag: "#D86A4C" },
    { name: "Fisika", colorTag: "#D98A2B" },
    { name: "Kimia", colorTag: "#2E7D5B" },
    { name: "Biologi", colorTag: "#5C768D" },
    { name: "Bahasa Indonesia", colorTag: "#B56576" },
    { name: "Bahasa Inggris", colorTag: "#8C6D53" },
  ];

  for (const subject of subjects) {
    await prisma.subject.upsert({
      where: { name: subject.name },
      update: { colorTag: subject.colorTag },
      create: {
        name: subject.name,
        colorTag: subject.colorTag,
        targetGrade: null,
      },
    });
  }

  // 4. 4 NotificationSchedule Slots
  const schedules: Array<{
    slotType: ScheduleSlotType;
    label: string;
    timeWib: string;
    dayOfWeek?: number;
    isEnabled: boolean;
  }> = [
    {
      slotType: ScheduleSlotType.MORNING_BRIEFING,
      label: "Briefing Kabar & Agenda Pagi",
      timeWib: "06:00",
      isEnabled: true,
    },
    {
      slotType: ScheduleSlotType.AFTERNOON_CHECKIN,
      label: "Cek PR & Jajan Sore",
      timeWib: "16:30",
      isEnabled: true,
    },
    {
      slotType: ScheduleSlotType.EVENING_HABIT,
      label: "Evaluasi Habit Malam",
      timeWib: "20:30",
      isEnabled: true,
    },
    {
      slotType: ScheduleSlotType.WEEKLY_WRAP,
      label: "Rapor Mingguan Lumo",
      timeWib: "19:30",
      dayOfWeek: 7,
      isEnabled: true,
    },
  ];

  for (const schedule of schedules) {
    await prisma.notificationSchedule.upsert({
      where: { slotType: schedule.slotType },
      update: {
        label: schedule.label,
        timeWib: schedule.timeWib,
        dayOfWeek: schedule.dayOfWeek ?? null,
      },
      create: {
        slotType: schedule.slotType,
        label: schedule.label,
        timeWib: schedule.timeWib,
        dayOfWeek: schedule.dayOfWeek ?? null,
        isEnabled: schedule.isEnabled,
      },
    });
  }

  // 5. 4 NewsTopics
  const topics = [
    {
      name: "Teknologi & AI",
      keywords: "kecerdasan buatan, Gemini AI, teknologi terbaru, gadget",
      sortOrder: 1,
    },
    {
      name: "Coding & Software",
      keywords: "pemrograman, web development, Next.js, open source",
      sortOrder: 2,
    },
    {
      name: "Berita Utama Indonesia",
      keywords: "berita terkini Indonesia, pendidikan nasional",
      sortOrder: 3,
    },
    {
      name: "Tips Belajar & Produktivitas",
      keywords: "teknik belajar efektif, persiapan UTBK SNBT, manajemen waktu",
      sortOrder: 4,
    },
  ];

  for (const topic of topics) {
    await prisma.newsTopic.upsert({
      where: { name: topic.name },
      update: {
        keywords: topic.keywords,
        sortOrder: topic.sortOrder,
      },
      create: {
        name: topic.name,
        keywords: topic.keywords,
        isActive: true,
        sortOrder: topic.sortOrder,
      },
    });
  }

  console.log("Lumo seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
