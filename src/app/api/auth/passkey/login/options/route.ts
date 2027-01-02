import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import {
  PASSKEY_CHALLENGE_TTL_SEC,
  PASSKEY_LOGIN_COOKIE,
  base64UrlToUint8Array,
  buildPasskeyCookieOptions,
  getAuthSecret,
  parseStoredTransports,
  resolveWebAuthnConfig,
  signHmacPayload,
} from "@/lib/webauthn";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const creds = await prisma.passkeyCredential.findMany({
      select: {
        credentialId: true,
        transports: true,
      },
    });

    if (creds.length === 0) {
      return NextResponse.json(
        { error: "Belum ada Passkey terdaftar. Daftar dulu di Pengaturan → Akun Pemilik." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const cfg = resolveWebAuthnConfig(request.url, request.headers);

    const options = await generateAuthenticationOptions({
      rpID: cfg.rpID,
      allowCredentials: creds.map((cred) => ({
        id: base64UrlToUint8Array(cred.credentialId),
        type: "public-key",
        transports: parseStoredTransports(cred.transports),
      })),
      userVerification: "preferred",
    });

    const challengeToken = signHmacPayload(
      {
        purpose: "login-challenge",
        challenge: options.challenge,
      },
      PASSKEY_CHALLENGE_TTL_SEC,
      getAuthSecret()
    );

    const res = NextResponse.json(options, {
      headers: { "Cache-Control": "no-store" },
    });
    res.cookies.set(
      PASSKEY_LOGIN_COOKIE,
      challengeToken,
      buildPasskeyCookieOptions(PASSKEY_CHALLENGE_TTL_SEC)
    );
    return res;
  } catch (error) {
    console.error("[passkey/login/options]", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Gagal memulai login Passkey." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
}
