import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/date-wib";
import { buildCsvWithBom } from "@/lib/export-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type ExportType = "json" | "finance_csv" | "tasks_csv" | "grades_csv";

function parseExportType(raw: string | null): ExportType | null {
  if (raw === "json") return "json";
  if (raw === "finance_csv") return "finance_csv";
  if (raw === "tasks_csv") return "tasks_csv";
  if (raw === "grades_csv") return "grades_csv";
  return null;
}

function buildDownloadHeaders(filename: string, contentType: string): HeadersInit {
  return {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

export async function GET(req: Request) {
  try {
    await requireOwnerSession();
  } catch {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const url = new URL(req.url);
  const type = parseExportType(url.searchParams.get("type") ?? "json");
  if (!type) {
    return NextResponse.json(
      { success: false, message: "Jenis ekspor tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const dateKey = getWibDateKey(new Date());

  try {
    if (type === "json") {
      const [
        profile,
        subjects,
        schedules,
        tasks,
        grades,
        habits,
        habitLogs,
        wallets,
        transactions,
        weeklyReports,
        dailyQuestLogs,
      ] = await Promise.all([
        prisma.userProfile.findUnique({
          where: { id: "fauzan-primary" },
          select: {
            name: true,
            totalXp: true,
            level: true,
            kkmDefault: true,
            expenseLimitPct: true,
            savingsTargetPct: true,
            themePreference: true,
          },
        }),
        prisma.subject.findMany({ orderBy: { name: "asc" } }),
        prisma.weeklySchedule.findMany({
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        }),
        prisma.task.findMany({ orderBy: { dueDate: "asc" } }),
        prisma.gradeRecord.findMany({ orderBy: { recordedAt: "desc" } }),
        prisma.habit.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.habitLog.findMany({ orderBy: { dateKey: "desc" } }),
        prisma.wallet.findMany({ orderBy: { type: "asc" } }),
        prisma.financeTransaction.findMany({ orderBy: { occurredAt: "desc" } }),
        prisma.weeklyReport.findMany({ orderBy: { weekKey: "desc" } }),
        prisma.dailyQuestLog.findMany({ orderBy: { dateKey: "desc" } }),
      ]);

      const payload = {
        app: "Lumo",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        exportedDateWib: dateKey,
        data: {
          profile,
          subjects,
          schedules,
          tasks,
          grades,
          habits,
          habitLogs,
          wallets,
          transactions,
          weeklyReports,
          dailyQuestLogs,
        },
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: buildDownloadHeaders(
          `lumo-backup-${dateKey}.json`,
          "application/json; charset=utf-8"
        ),
      });
    }

    if (type === "finance_csv") {
      const txns = await prisma.financeTransaction.findMany({
        include: {
          fromWallet: { select: { name: true, type: true } },
          toWallet: { select: { name: true, type: true } },
        },
        orderBy: { occurredAt: "desc" },
      });

      const csv = buildCsvWithBom(
        [
          "Tanggal (WIB)",
          "Jenis",
          "Nominal (Rp)",
          "Kategori",
          "Dari Kantong",
          "Ke Kantong",
          "Catatan",
        ],
        txns.map((t) => [
          getWibDateKey(t.occurredAt),
          t.type,
          t.amount,
          t.category,
          t.fromWallet?.name ?? "",
          t.toWallet?.name ?? "",
          t.note ?? "",
        ])
      );

      return new NextResponse(csv, {
        status: 200,
        headers: buildDownloadHeaders(
          `lumo-keuangan-${dateKey}.csv`,
          "text/csv; charset=utf-8"
        ),
      });
    }

    if (type === "tasks_csv") {
      const tasks = await prisma.task.findMany({
        include: { subject: { select: { name: true } } },
        orderBy: { dueDate: "asc" },
      });

      const csv = buildCsvWithBom(
        [
          "Judul",
          "Jenis",
          "Mapel",
          "Tenggat (WIB)",
          "Selesai",
          "Disematkan",
          "Catatan",
        ],
        tasks.map((t) => [
          t.title,
          t.taskType,
          t.subject?.name ?? "",
          getWibDateKey(t.dueDate),
          t.isCompleted ? "Ya" : "Belum",
          t.isPinned ? "Ya" : "Tidak",
          t.notes ?? "",
        ])
      );

      return new NextResponse(csv, {
        status: 200,
        headers: buildDownloadHeaders(
          `lumo-tugas-${dateKey}.csv`,
          "text/csv; charset=utf-8"
        ),
      });
    }

    // grades_csv
    const grades = await prisma.gradeRecord.findMany({
      include: { subject: { select: { name: true, targetGrade: true } } },
      orderBy: { recordedAt: "desc" },
    });

    const csv = buildCsvWithBom(
      [
        "Tanggal (WIB)",
        "Mapel",
        "Kategori",
        "Skor",
        "Target PTN",
        "Keterangan",
      ],
      grades.map((g) => [
        getWibDateKey(g.recordedAt),
        g.subject.name,
        g.category,
        g.score,
        g.subject.targetGrade ?? "",
        g.title ?? "",
      ])
    );

    return new NextResponse(csv, {
      status: 200,
      headers: buildDownloadHeaders(
        `lumo-nilai-${dateKey}.csv`,
        "text/csv; charset=utf-8"
      ),
    });
  } catch (error) {
    console.error("[export]", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { success: false, message: "Gagal membuat berkas ekspor." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
