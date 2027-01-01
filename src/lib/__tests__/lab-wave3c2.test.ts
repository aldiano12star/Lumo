import { describe, expect, it } from "vitest";
import {
  inferPasskeyDeviceName,
  resolveWebAuthnConfig,
  signHmacPayload,
  verifyHmacPayload,
} from "@/lib/webauthn";
import {
  DEMO_RECEIPT_TEXTS,
  parseIndonesianReceiptText,
  toFinanceWalletType,
} from "@/lib/lab-receipt-ocr";

describe("webauthn HMAC tokens", () => {
  const secret = "unit-test-secret-for-lumo-webauthn";
  const now = 1_700_000_000_000;

  it("signs and verifies valid challenge and ticket tokens", () => {
    const token = signHmacPayload(
      { purpose: "login-challenge", challenge: "abc123" },
      300,
      secret,
      now
    );

    const verified = verifyHmacPayload<{
      purpose: "login-challenge";
      challenge: string;
    }>(token, secret, {
      expectedPurpose: "login-challenge",
      nowMs: now + 10_000,
    });

    expect(verified).not.toBeNull();
    expect(verified?.challenge).toBe("abc123");
    expect(verified?.purpose).toBe("login-challenge");
  });

  it("rejects expired tokens", () => {
    const token = signHmacPayload(
      { purpose: "passkey-login-ticket", credentialId: "cred-1" },
      30,
      secret,
      now
    );

    const expired = verifyHmacPayload(token, secret, {
      expectedPurpose: "passkey-login-ticket",
      nowMs: now + 31_000,
    });
    expect(expired).toBeNull();
  });

  it("rejects tampered payloads or signatures", () => {
    const token = signHmacPayload(
      { purpose: "register-challenge", challenge: "orig" },
      300,
      secret,
      now
    );
    const [, sig] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({
        purpose: "register-challenge",
        challenge: "forged",
        exp: now + 300_000,
      }),
      "utf8"
    ).toString("base64url");

    expect(
      verifyHmacPayload(`${forgedPayload}.${sig}`, secret, {
        expectedPurpose: "register-challenge",
        nowMs: now + 1000,
      })
    ).toBeNull();
    expect(
      verifyHmacPayload(`${token}x`, secret, {
        expectedPurpose: "register-challenge",
        nowMs: now + 1000,
      })
    ).toBeNull();
  });

  it("rejects tokens with mismatched purpose", () => {
    const token = signHmacPayload(
      { purpose: "login-challenge", challenge: "abc" },
      300,
      secret,
      now
    );

    expect(
      verifyHmacPayload(token, secret, {
        expectedPurpose: "passkey-login-ticket",
        nowMs: now + 1000,
      })
    ).toBeNull();
  });
});

describe("resolveWebAuthnConfig & inferPasskeyDeviceName", () => {
  it("resolves localhost origin cleanly", () => {
    const cfg = resolveWebAuthnConfig(
      "http://localhost:3000/api/auth/passkey/login/options",
      new Headers({ host: "localhost:3000" }),
      "http://localhost:3000"
    );
    expect(cfg).toEqual({
      rpName: "Lumo Companion",
      rpID: "localhost",
      origin: "http://localhost:3000",
    });
  });

  it("uses first value of comma-separated x-forwarded-host on Vercel", () => {
    const cfg = resolveWebAuthnConfig(
      "https://internal.vercel/api/auth/passkey/login/options",
      new Headers({
        "x-forwarded-host": "lumo-7cqr.vercel.app, edge.internal",
        "x-forwarded-proto": "https, http",
      }),
      "https://lumo-7cqr.vercel.app"
    );
    expect(cfg).toEqual({
      rpName: "Lumo Companion",
      rpID: "lumo-7cqr.vercel.app",
      origin: "https://lumo-7cqr.vercel.app",
    });
  });

  it("rejects mismatched host origin when app URL is configured", () => {
    expect(() =>
      resolveWebAuthnConfig(
        "https://evil.example/api/auth/passkey/login/options",
        new Headers({ "x-forwarded-host": "evil.example", "x-forwarded-proto": "https" }),
        "https://lumo-7cqr.vercel.app"
      )
    ).toThrow(/Origin/);
  });

  it("infers friendly device names from user agents", () => {
    expect(
      inferPasskeyDeviceName(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36"
      )
    ).toBe("Android Chrome");
    expect(
      inferPasskeyDeviceName(
        "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0"
      )
    ).toBe("Linux Firefox");
    expect(inferPasskeyDeviceName("")).toBe("Perangkat Passkey");
  });
});

describe("parseIndonesianReceiptText", () => {
  it("picks TOTAL 24.500 and ignores KEMBALI 25.500", () => {
    const res = parseIndonesianReceiptText(DEMO_RECEIPT_TEXTS[0].rawText);
    expect(res.merchant).toBe("Indomaret");
    expect(res.totalAmount).toBe(24500);
    expect(res.walletType).toBe("tunai");
    expect(toFinanceWalletType(res.walletType)).toBe("CASH");
    expect(res.itemCount).toBe(4);
    expect(res.confidence).toBe("high");
    expect(res.suggestedNote).toContain("Indomaret");
  });

  it("detects QRIS receipts as ewallet", () => {
    const res = parseIndonesianReceiptText(DEMO_RECEIPT_TEXTS[1].rawText);
    expect(res.merchant).toBe("Kopi Kenangan");
    expect(res.totalAmount).toBe(24000);
    expect(res.walletType).toBe("ewallet");
    expect(toFinanceWalletType(res.walletType)).toBe("EWALLET");
  });

  it("handles OCR noise like letter O in prices", () => {
    const noisy = [
      "WARTEG BAHARI",
      "Nasi + Telur 12.O00",
      "TOTAL Rp 12.O00",
      "TUNAI Rp 20.000",
      "KEMBALI Rp 8.000",
    ].join("\n");

    const res = parseIndonesianReceiptText(noisy);
    expect(res.merchant).toBe("Warteg");
    expect(res.totalAmount).toBe(12000);
    expect(res.walletType).toBe("tunai");
  });

  it("returns null totalAmount safely for empty or random text", () => {
    expect(parseIndonesianReceiptText("").totalAmount).toBeNull();
    expect(parseIndonesianReceiptText("   \n  ").totalAmount).toBeNull();
    const random = parseIndonesianReceiptText("halo ini bukan struk belanja");
    expect(random.totalAmount).toBeNull();
    expect(random.confidence).toBe("low");
  });
});
