import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireOwnerSession();
  } catch {
    return NextResponse.json(
      { error: "Akses ditolak: Sesi tidak sah." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const credentials = await prisma.passkeyCredential.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deviceName: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
    return NextResponse.json(
      { ok: true, credentials },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[passkey/credentials GET]", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Gagal memuat daftar Passkey." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
