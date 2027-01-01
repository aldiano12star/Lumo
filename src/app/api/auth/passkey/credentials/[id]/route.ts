import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const idSchema = z.string().cuid();

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireOwnerSession();
  } catch {
    return NextResponse.json(
      { error: "Akses ditolak: Sesi tidak sah." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "ID Passkey tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const deleted = await prisma.passkeyCredential.deleteMany({
      where: { id: parsed.data },
    });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Passkey tidak ditemukan." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[passkey/credentials DELETE]", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Gagal menghapus Passkey." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
