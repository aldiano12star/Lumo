import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pushSubscriptionSchema } from "@/lib/validations/settings.schema";

const deleteBodySchema = z.object({
  endpoint: z.string().url(),
});

export async function POST(req: Request) {
  try {
    await requireOwnerSession();
    const json = await req.json();
    const parsed = pushSubscriptionSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Payload push subscription tidak valid." },
        { status: 400 }
      );
    }

    const { endpoint, keys } = parsed.data;
    const userAgent = req.headers.get("user-agent") ?? null;

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
      create: {
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Perangkat berhasil didaftarkan untuk Web Push.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mendaftarkan Web Push.";
    const status = message.includes("Akses ditolak") ? 401 : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireOwnerSession();
    const json = await req.json();
    const parsed = deleteBodySchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Endpoint tidak valid." },
        { status: 400 }
      );
    }

    await prisma.pushSubscription.deleteMany({
      where: { endpoint: parsed.data.endpoint },
    });

    return NextResponse.json({
      success: true,
      message: "Langganan Web Push perangkat dihapus.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus Web Push.";
    const status = message.includes("Akses ditolak") ? 401 : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
