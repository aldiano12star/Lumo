import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await prisma.$queryRaw<
      Array<{ ok: number; database_name: string }>
    >`SELECT 1 AS ok, current_database() AS database_name`;

    return NextResponse.json({
      ok: true,
      database: rows[0]?.database_name ?? null,
      branch: process.env.NEON_BRANCH ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database connection failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
