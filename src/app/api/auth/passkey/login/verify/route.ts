import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/types";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  PASSKEY_LOGIN_COOKIE,
  PASSKEY_TICKET_TTL_SEC,
  base64UrlToUint8Array,
  buildPasskeyCookieOptions,
  getAuthSecret,
  parseStoredTransports,
  resolveWebAuthnConfig,
  signHmacPayload,
  verifyHmacPayload,
} from "@/lib/webauthn";

export const dynamic = "force-dynamic";

const loginVerifySchema = z.object({
  id: z.string().min(1),
  rawId: z.string().optional(),
  type: z.literal("public-key"),
  response: z.record(z.string(), z.unknown()),
  clientExtensionResults: z.record(z.string(), z.unknown()).optional(),
  authenticatorAttachment: z.string().optional(),
});

function clearLoginCookie(res: NextResponse) {
  res.cookies.set(PASSKEY_LOGIN_COOKIE, "", buildPasskeyCookieOptions(0));
}

export async function POST(request: NextRequest) {
  let secret: string;
  try {
    secret = getAuthSecret();
  } catch {
    const res = NextResponse.json(
      { error: "Konfigurasi autentikasi server belum lengkap." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
    clearLoginCookie(res);
    return res;
  }

  const rawCookie = request.cookies.get(PASSKEY_LOGIN_COOKIE)?.value;
  const challengePayload = verifyHmacPayload<{
    purpose: "login-challenge";
    challenge: string;
  }>(rawCookie, secret, { expectedPurpose: "login-challenge" });

  if (!challengePayload || typeof challengePayload.challenge !== "string") {
    const res = NextResponse.json(
      { error: "Sesi verifikasi sidik jari kedaluwarsa. Silakan coba lagi." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
    clearLoginCookie(res);
    return res;
  }

  try {
    const json = (await request.json()) as unknown;
    const parsed = loginVerifySchema.safeParse(json);
    if (!parsed.success) {
      const res = NextResponse.json(
        { error: "Respon Passkey tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
      clearLoginCookie(res);
      return res;
    }

    const assertion = json as AuthenticationResponseJSON;
    const cred = await prisma.passkeyCredential.findUnique({
      where: { credentialId: parsed.data.id },
    });

    if (!cred) {
      const res = NextResponse.json(
        { error: "Passkey tidak dikenali atau sudah dihapus." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
      clearLoginCookie(res);
      return res;
    }

    const cfg = resolveWebAuthnConfig(request.url, request.headers);

    const verification = await verifyAuthenticationResponse({
      response: assertion,
      expectedChallenge: challengePayload.challenge,
      expectedOrigin: cfg.origin,
      expectedRPID: cfg.rpID,
      authenticator: {
        credentialID: base64UrlToUint8Array(cred.credentialId),
        credentialPublicKey: base64UrlToUint8Array(cred.publicKey),
        counter: cred.counter,
        transports: parseStoredTransports(cred.transports),
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      const res = NextResponse.json(
        { error: "Verifikasi biometrik gagal." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
      clearLoginCookie(res);
      return res;
    }

    await prisma.passkeyCredential.update({
      where: { id: cred.id },
      data: {
        counter: verification.authenticationInfo.newCounter,
        lastUsedAt: new Date(),
      },
    });

    const passkeyTicket = signHmacPayload(
      {
        purpose: "passkey-login-ticket",
        credentialId: cred.credentialId,
        userId: "fauzan-primary",
        nonce: randomUUID(),
      },
      PASSKEY_TICKET_TTL_SEC,
      secret
    );

    const res = NextResponse.json(
      { ok: true, passkeyTicket },
      { headers: { "Cache-Control": "no-store" } }
    );
    clearLoginCookie(res);
    return res;
  } catch (error) {
    console.error("[passkey/login/verify]", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    const res = NextResponse.json(
      { error: "Login Passkey gagal diverifikasi." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
    clearLoginCookie(res);
    return res;
  }
}
