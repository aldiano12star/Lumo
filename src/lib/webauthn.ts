import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/types";

export const PASSKEY_RP_NAME = "Lumo Companion";
export const PASSKEY_REGISTER_COOKIE = "lumo_passkey_reg_challenge";
export const PASSKEY_LOGIN_COOKIE = "lumo_passkey_login_challenge";
export const PASSKEY_CHALLENGE_TTL_SEC = 5 * 60; // 5 menit
export const PASSKEY_TICKET_TTL_SEC = 30; // 30 detik sekali pakai

export type HmacPurpose =
  | "register-challenge"
  | "login-challenge"
  | "passkey-login-ticket";

const VALID_PURPOSES = new Set<HmacPurpose>([
  "register-challenge",
  "login-challenge",
  "passkey-login-ticket",
]);

const VALID_TRANSPORTS = new Set<AuthenticatorTransportFuture>([
  "ble",
  "cable",
  "hybrid",
  "internal",
  "nfc",
  "smart-card",
  "usb",
]);

export interface WebAuthnConfig {
  rpName: string;
  rpID: string;
  origin: string;
}

export interface HmacVerifyOptions {
  expectedPurpose?: HmacPurpose;
  nowMs?: number;
}

interface HeaderLike {
  get(name: string): string | null;
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("AUTH_SECRET tidak tersedia di environment server.");
  }
  return secret;
}

export function resolveWebAuthnConfig(
  requestUrl: string,
  headers: HeaderLike,
  envAppUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL
): WebAuthnConfig {
  const reqUrl = new URL(requestUrl);
  const forwardedHost = headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const hostHeader = headers.get("host")?.trim();
  const rawHost = forwardedHost || hostHeader || reqUrl.host;

  const forwardedProto = headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    ?.toLowerCase();
  const reqProto = reqUrl.protocol.replace(":", "").toLowerCase();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : reqProto === "http"
      ? "http"
      : "https";

  if (!rawHost || /[\s/\\@?#]/.test(rawHost)) {
    throw new Error("Header host WebAuthn tidak valid.");
  }

  const candidateUrl = new URL(`${proto}://${rawHost}`);
  const isLoopback =
    candidateUrl.hostname === "localhost" ||
    candidateUrl.hostname === "127.0.0.1";

  const trimmedAppUrl = envAppUrl?.trim();
  if (trimmedAppUrl) {
    const appUrl = new URL(trimmedAppUrl);
    if (candidateUrl.origin === appUrl.origin) {
      return {
        rpName: PASSKEY_RP_NAME,
        rpID: appUrl.hostname,
        origin: appUrl.origin,
      };
    }

    // Izinkan localhost / 127.0.0.1 saat pengembangan lokal
    if (isLoopback && process.env.NODE_ENV !== "production") {
      return {
        rpName: PASSKEY_RP_NAME,
        rpID: candidateUrl.hostname,
        origin: candidateUrl.origin,
      };
    }

    throw new Error("Origin permintaan tidak cocok dengan domain aplikasi.");
  }

  return {
    rpName: PASSKEY_RP_NAME,
    rpID: candidateUrl.hostname,
    origin: candidateUrl.origin,
  };
}

export function signHmacPayload<T extends { purpose: HmacPurpose }>(
  payload: T,
  ttlSeconds: number,
  secret: string,
  nowMs: number = Date.now()
): string {
  if (!secret) {
    throw new Error("Secret HMAC tidak boleh kosong.");
  }
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  const envelope = {
    ...payload,
    exp: nowMs + safeTtl * 1000,
  };
  const dataB64 = Buffer.from(JSON.stringify(envelope), "utf8").toString(
    "base64url"
  );
  const sigB64 = createHmac("sha256", secret)
    .update(dataB64)
    .digest("base64url");
  return `${dataB64}.${sigB64}`;
}

export function verifyHmacPayload<T extends { purpose: HmacPurpose }>(
  token: string | undefined | null,
  secret: string,
  options?: HmacVerifyOptions
): (T & { exp: number }) | null {
  if (!token || !secret || typeof token !== "string") {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [dataB64, sigB64] = parts;
  if (!dataB64 || !sigB64) {
    return null;
  }

  const expectedSig = createHmac("sha256", secret).update(dataB64).digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, "base64url");
  } catch {
    return null;
  }

  if (
    expectedSig.length !== actualSig.length ||
    !timingSafeEqual(expectedSig, actualSig)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(dataB64, "base64url").toString("utf8")
    ) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    const nowMs = options?.nowMs ?? Date.now();
    if (typeof record.exp !== "number" || !Number.isFinite(record.exp)) {
      return null;
    }
    if (record.exp <= nowMs) {
      return null;
    }

    const purpose = record.purpose;
    if (typeof purpose !== "string" || !VALID_PURPOSES.has(purpose as HmacPurpose)) {
      return null;
    }
    if (options?.expectedPurpose && purpose !== options.expectedPurpose) {
      return null;
    }

    return record as T & { exp: number };
  } catch {
    return null;
  }
}

export function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export function base64UrlToUint8Array(base64url: string): Uint8Array {
  return new Uint8Array(Buffer.from(base64url, "base64url"));
}

export function parseStoredTransports(
  raw: string | null | undefined
): AuthenticatorTransportFuture[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return undefined;
    const clean = parsed.filter(
      (item): item is AuthenticatorTransportFuture =>
        typeof item === "string" &&
        VALID_TRANSPORTS.has(item as AuthenticatorTransportFuture)
    );
    return clean.length > 0 ? clean : undefined;
  } catch {
    return undefined;
  }
}

export function inferPasskeyDeviceName(
  userAgent: string | null | undefined
): string {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "Perangkat Passkey";

  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Firefox\//i.test(ua)
    ? "Firefox"
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua)
    ? "Chrome"
    : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
    ? "Safari"
    : "Browser";

  if (/Android/i.test(ua)) return `Android ${browser}`;
  if (/iPhone/i.test(ua)) return `iPhone ${browser}`;
  if (/iPad/i.test(ua)) return `iPad ${browser}`;
  if (/Windows/i.test(ua)) return `Windows ${browser}`;
  if (/Macintosh|Mac OS X/i.test(ua)) return `Mac ${browser}`;
  if (/Linux/i.test(ua)) return `Linux ${browser}`;

  return `Perangkat ${browser}`;
}

export function buildPasskeyCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
