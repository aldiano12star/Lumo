import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  getTaskDaysBeforeWib,
  getTriggerKeyForSlot,
  getWibTimeParts,
  shouldSendTaskReminder,
  shouldTriggerScheduleSlot,
} from "@/lib/cron-schedule";
import {
  CUSTOM_REMINDER_WINDOW_MINUTES,
  isCustomReminderDue,
} from "@/lib/custom-reminders";
import { dispatchNotification } from "@/lib/notification-dispatcher";
import { buildDailyScheduleBriefing } from "@/lib/morning-briefing";
import { getWibDateKey } from "@/lib/date-wib";
import { prisma } from "@/lib/prisma";
import {
  generateAndSaveWeeklyReport,
} from "@/server/helpers/briefing-report";

export const dynamic = "force-dynamic";

function isValidCronAuthorization(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const token = authHeader.slice(7).trim();
  const tokenBuf = Buffer.from(token);
  const secretBuf = Buffer.from(secret);

  if (tokenBuf.length !== secretBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(tokenBuf, secretBuf);
}

function getWibTodayRange(dateKey: string): { start: Date; end: Date } {
  const [y, m, d] = dateKey.split("-").map(Number);
  return {
    start: new Date(Date.UTC(y, m - 1, d, -7, 0, 0, 0)),
    end: new Date(Date.UTC(y, m - 1, d + 1, -7, 0, 0, 0)),
  };
}

export async function GET(req: Request) {
  if (!isValidCronAuthorization(req.headers.get("authorization"))) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const now = new Date();
    const wibParts = getWibTimeParts(now);
    const executedSlots: string[] = [];
    const skippedSlots: Array<{ slot: string; skipped: true; reason: string }> = [];
    let taskRemindersSent = 0;
    let customRemindersSent = 0;

    // 1. Evaluate NotificationSchedule slots
    const schedules = await prisma.notificationSchedule.findMany({
      orderBy: { slotType: "asc" },
    });

    for (const slot of schedules) {
      if (!shouldTriggerScheduleSlot(slot, wibParts)) {
        continue;
      }

      const triggerKey = getTriggerKeyForSlot(slot.slotType, wibParts);

      // Claim triggerKey idempotently first to avoid concurrent duplicate runs
      const claimed = await prisma.notificationSchedule.updateMany({
        where: {
          id: slot.id,
          OR: [
            { lastTriggeredKey: null },
            { lastTriggeredKey: { not: triggerKey } },
          ],
        },
        data: { lastTriggeredKey: triggerKey },
      });

      if (claimed.count === 0) continue;

      if (slot.slotType === "MORNING_BRIEFING") {
        const dayNames = [
          "Senin",
          "Selasa",
          "Rabu",
          "Kamis",
          "Jumat",
          "Sabtu",
          "Minggu",
        ];
        const dayName = dayNames[wibParts.dayOfWeek - 1] ?? "Hari ini";
        const [y, m, d] = wibParts.dateKey.split("-").map(Number);
        const tomorrowKey = getWibDateKey(
          new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0))
        );

        const [todaySchedules, openTasks, activeHabits] = await Promise.all([
          prisma.weeklySchedule.findMany({
            where: { dayOfWeek: wibParts.dayOfWeek, isActive: true },
            orderBy: { startTime: "asc" },
            select: {
              startTime: true,
              endTime: true,
              title: true,
              location: true,
            },
          }),
          prisma.task.findMany({
            where: { isCompleted: false },
            include: { subject: { select: { name: true } } },
            orderBy: { dueDate: "asc" },
            take: 25,
          }),
          prisma.habit.findMany({
            where: { isActive: true },
            include: {
              logs: {
                where: { dateKey: wibParts.dateKey },
                take: 1,
                select: { isCompleted: true },
              },
            },
            orderBy: { sortOrder: "asc" },
          }),
        ]);

        const urgentTasks = openTasks
          .map((t) => {
            const taskKey = getWibDateKey(t.dueDate);
            if (taskKey < wibParts.dateKey) {
              return {
                title: t.title,
                subjectName: t.subject?.name ?? null,
                statusLabel: "Terlambat" as const,
              };
            }
            if (taskKey === wibParts.dateKey) {
              return {
                title: t.title,
                subjectName: t.subject?.name ?? null,
                statusLabel: "Hari ini" as const,
              };
            }
            if (taskKey === tomorrowKey) {
              return {
                title: t.title,
                subjectName: t.subject?.name ?? null,
                statusLabel: "Besok" as const,
              };
            }
            return null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        const pendingHabits = activeHabits
          .filter((h) => !h.logs[0]?.isCompleted)
          .map((h) => ({ title: h.title }));

        const briefing = buildDailyScheduleBriefing({
          dayName,
          schedules: todaySchedules,
          urgentTasks,
          pendingHabits,
        });

        await dispatchNotification({
          title: briefing.title,
          body: briefing.body,
          channel: "BRIEFING",
          linkUrl: briefing.targetUrl,
        });
      } else if (slot.slotType === "AFTERNOON_CHECKIN") {
        const { start, end } = getWibTodayRange(wibParts.dateKey);
        const [pendingTasks, todayTxnsCount] = await Promise.all([
          prisma.task.count({ where: { isCompleted: false } }),
          prisma.financeTransaction.count({
            where: { occurredAt: { gte: start, lt: end } },
          }),
        ]);

        const body =
          todayTxnsCount === 0
            ? `Sore! Ada PR baru dari sekolah hari ini (${pendingTasks} tugas aktif)? Sekalian, jajan hari ini belum tercatat—yuk catat kilat bareng Lumo!`
            : `Sore! Masih ada ${pendingTasks} tugas aktif yang nunggu. Kalau ada PR baru sepulang sekolah, tinggal ketik bebas di Quick Capture ya.`;

        await dispatchNotification({
          title: "Cek Sore Bareng Lumo",
          body,
          channel: "CHECKIN",
          linkUrl: "/?capture=ai",
        });
      } else if (slot.slotType === "EVENING_HABIT") {
        const habits = await prisma.habit.findMany({
          where: { isActive: true },
          include: {
            logs: {
              where: { dateKey: wibParts.dateKey },
              take: 1,
            },
          },
          orderBy: { sortOrder: "asc" },
        });

        const unfinished = habits.filter((h) => !h.logs[0]?.isCompleted);
        const body =
          habits.length === 0
            ? "Malam! Kalau mau mulai rutinitas ringan sebelum tidur, kamu bisa tambah habit di Lumo kapan aja."
            : unfinished.length === 0
            ? `Keren banget! Semua ${habits.length} habit hari ini sudah tuntas. Istirahat yang nyenyak malam ini ya.`
            : `Malam! Masih ada ${unfinished.length} habit yang tersisa (${unfinished
                .slice(0, 3)
                .map((h) => h.title)
                .join(", ")}). Yuk centang pelan-pelan sebelum tidur.`;

        await dispatchNotification({
          title: "Evaluasi Habit Malam",
          body,
          channel: "HABIT",
          linkUrl: "/habit",
        });
      } else if (slot.slotType === "WEEKLY_WRAP") {
        await generateAndSaveWeeklyReport();
        await dispatchNotification({
          title: "Rapor Mingguan Lumo Terbit",
          body: "Evaluasi jujur dan catatan langkah minggu depan sudah siap kamu baca!",
          channel: "WEEKLY_WRAP",
          linkUrl: "/rapor",
        });
      }

      executedSlots.push(slot.slotType);
    }

    // 2. Sweep H-3..H-1 Task Reminders
    const activeTasks = await prisma.task.findMany({
      where: { isCompleted: false },
      include: {
        subject: { select: { name: true } },
        reminders: { select: { daysBefore: true } },
      },
    });

    for (const task of activeTasks) {
      const daysBefore = getTaskDaysBeforeWib(task.dueDate, wibParts.dateKey);
      if (!shouldSendTaskReminder(task, daysBefore)) {
        continue;
      }

      const alreadySent = task.reminders.some(
        (r) => r.daysBefore === daysBefore
      );
      if (alreadySent) {
        continue;
      }

      await prisma.taskReminderLog.create({
        data: {
          taskId: task.id,
          daysBefore,
          sentDateKey: wibParts.dateKey,
        },
      });

      const subjectPrefix = task.subject ? `[${task.subject.name}] ` : "";
      await dispatchNotification({
        title: `Pengingat H-${daysBefore}: ${subjectPrefix}${task.title}`,
        body:
          daysBefore === 1
            ? "Tenggatnya besok! Cek lagi detailnya biar tidak mepet."
            : `Masih ada waktu ${daysBefore} hari lagi menuju tenggat—cicil pelan-pelan yuk.`,
        channel: "TASK_REMINDER",
        linkUrl: "/tugas",
        tag: `lumo-task-${task.id}-${daysBefore}`,
      });

      taskRemindersSent += 1;
    }

    // 3. Sweep Custom WIB Reminders (idempotent daily guard + 30-min jitter window)
    const activeCustomReminders = await prisma.customReminder.findMany({
      where: { enabled: true },
      orderBy: { timeWib: "asc" },
    });

    for (const reminder of activeCustomReminders) {
      if (
        !isCustomReminderDue(
          reminder,
          wibParts.dateKey,
          wibParts.minutesSinceMidnight,
          CUSTOM_REMINDER_WINDOW_MINUTES
        )
      ) {
        continue;
      }

      // Claim atomically before sending to avoid concurrent duplicate delivery
      const claimed = await prisma.customReminder.updateMany({
        where: {
          id: reminder.id,
          enabled: true,
          OR: [
            { lastSentDateWib: null },
            { lastSentDateWib: { not: wibParts.dateKey } },
          ],
        },
        data: { lastSentDateWib: wibParts.dateKey },
      });

      if (claimed.count === 0) continue;

      await dispatchNotification({
        title: reminder.title,
        body: reminder.message,
        channel: "CUSTOM",
        linkUrl: "/",
        tag: `lumo-custom-${reminder.id}`,
      });

      customRemindersSent += 1;
    }

    return NextResponse.json({
      success: true,
      executedSlots,
      skippedSlots,
      taskRemindersSent,
      customRemindersSent,
    });
  } catch (error) {
    const errName = error instanceof Error ? error.name : "UnknownError";
    console.error("[cron/dispatch]", { errorName: errName });
    return NextResponse.json(
      { success: false, message: "Cron dispatch failed" },
      { status: 500 }
    );
  }
}
