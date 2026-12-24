import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      { ok: true },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    const err = error as { name?: unknown; code?: unknown } | null;
    console.error("[health/db]", {
      name: typeof err?.name === "string" ? err.name : "UnknownError",
      code: typeof err?.code === "string" ? err.code : undefined,
    });

    return NextResponse.json(
      { ok: false, errorCode: "DB_UNAVAILABLE" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
