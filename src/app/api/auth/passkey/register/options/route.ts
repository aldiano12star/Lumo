import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  PASSKEY_CHALLENGE_TTL_SEC,
  PASSKEY_REGISTER_COOKIE,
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
    const session = await requireOwnerSession();
    const cfg = resolveWebAuthnConfig(request.url, request.headers);

    const existing = await prisma.passkeyCredential.findMany({
      select: {
        credentialId: true,
        transports: true,
      },
    });

    const userEmail =
      session.user?.email?.trim() ||
      process.env.ALLOWED_USER_EMAIL?.trim() ||
      "owner@lumo.local";

    const options = await generateRegistrationOptions({
      rpName: cfg.rpName,
      rpID: cfg.rpID,
      userID: "fauzan-primary",
      userName: userEmail,
      userDisplayName: session.user?.name?.trim() || "Fauzan",
      attestationType: "none",
      excludeCredentials: existing.map((cred) => ({
        id: base64UrlToUint8Array(cred.credentialId),
        type: "public-key",
        transports: parseStoredTransports(cred.transports),
      })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
    });

    const challengeToken = signHmacPayload(
      {
        purpose: "register-challenge",
        challenge: options.challenge,
      },
      PASSKEY_CHALLENGE_TTL_SEC,
      getAuthSecret()
    );

    const res = NextResponse.json(options, {
      headers: { "Cache-Control": "no-store" },
    });
    res.cookies.set(
      PASSKEY_REGISTER_COOKIE,
      challengeToken,
      buildPasskeyCookieOptions(PASSKEY_CHALLENGE_TTL_SEC)
    );
    return res;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyiapkan pendaftaran Passkey.";
    const status = message.startsWith("Akses ditolak") ? 401 : 400;
    return NextResponse.json(
      { error: status === 401 ? "Akses ditolak: Sesi tidak sah." : message },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
