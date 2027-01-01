import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/types";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  PASSKEY_REGISTER_COOKIE,
  buildPasskeyCookieOptions,
  getAuthSecret,
  inferPasskeyDeviceName,
  resolveWebAuthnConfig,
  uint8ArrayToBase64Url,
  verifyHmacPayload,
} from "@/lib/webauthn";

export const dynamic = "force-dynamic";

const registerVerifySchema = z.object({
  response: z.record(z.string(), z.unknown()),
  deviceName: z.string().trim().max(60).optional(),
});

function clearRegisterCookie(res: NextResponse) {
  res.cookies.set(PASSKEY_REGISTER_COOKIE, "", buildPasskeyCookieOptions(0));
}

export async function POST(request: NextRequest) {
  try {
    await requireOwnerSession();
  } catch {
    return NextResponse.json(
      { error: "Akses ditolak: Sesi tidak sah." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawCookie = request.cookies.get(PASSKEY_REGISTER_COOKIE)?.value;
  let challengePayload: { purpose: "register-challenge"; challenge: string } | null =
    null;

  try {
    challengePayload = verifyHmacPayload<{
      purpose: "register-challenge";
      challenge: string;
    }>(rawCookie, getAuthSecret(), { expectedPurpose: "register-challenge" });
  } catch {
    challengePayload = null;
  }

  if (!challengePayload || typeof challengePayload.challenge !== "string") {
    const res = NextResponse.json(
      { error: "Sesi pendaftaran Passkey kedaluwarsa. Silakan coba lagi." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
    clearRegisterCookie(res);
    return res;
  }

  try {
    const json = (await request.json()) as unknown;
    const parsed = registerVerifySchema.safeParse(json);
    if (!parsed.success) {
      const res = NextResponse.json(
        { error: "Data pendaftaran Passkey tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
      clearRegisterCookie(res);
      return res;
    }

    const cfg = resolveWebAuthnConfig(request.url, request.headers);
    const attestation = parsed.data.response as unknown as RegistrationResponseJSON;

    const verification = await verifyRegistrationResponse({
      response: attestation,
      expectedChallenge: challengePayload.challenge,
      expectedOrigin: cfg.origin,
      expectedRPID: cfg.rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      const res = NextResponse.json(
        { error: "Verifikasi Passkey gagal. Coba ulangi pemindaian." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
      clearRegisterCookie(res);
      return res;
    }

    const info = verification.registrationInfo;
    const credentialId = uint8ArrayToBase64Url(info.credentialID);
    const publicKey = uint8ArrayToBase64Url(info.credentialPublicKey);
    const transportsRaw = attestation.response?.transports;
    const transports =
      Array.isArray(transportsRaw) && transportsRaw.length > 0
        ? JSON.stringify(transportsRaw.filter((t) => typeof t === "string"))
        : null;

    const deviceName =
      parsed.data.deviceName?.trim() ||
      inferPasskeyDeviceName(request.headers.get("user-agent"));

    const saved = await prisma.passkeyCredential.upsert({
      where: { credentialId },
      update: {
        publicKey,
        counter: info.counter,
        transports,
        deviceName,
        lastUsedAt: new Date(),
      },
      create: {
        credentialId,
        publicKey,
        counter: info.counter,
        transports,
        deviceName,
      },
      select: {
        id: true,
        deviceName: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    const res = NextResponse.json(
      { ok: true, credential: saved },
      { headers: { "Cache-Control": "no-store" } }
    );
    clearRegisterCookie(res);
    return res;
  } catch (error) {
    console.error("[passkey/register/verify]", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    const res = NextResponse.json(
      { error: "Pendaftaran Passkey gagal diverifikasi." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
    clearRegisterCookie(res);
    return res;
  }
}
