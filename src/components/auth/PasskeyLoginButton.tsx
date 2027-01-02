"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";

export function PasskeyLoginButton() {
  const router = useRouter();
  const [supported, setSupported] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { browserSupportsWebAuthn } = await import(
          "@simplewebauthn/browser"
        );
        if (active && browserSupportsWebAuthn()) {
          setSupported(true);
        }
      } catch {
        if (active) setSupported(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!supported) {
    return null;
  }

  async function handlePasskeyLogin() {
    setPending(true);
    setFeedback(null);

    try {
      const { startAuthentication } = await import("@simplewebauthn/browser");

      const optRes = await fetch("/api/auth/passkey/login/options", {
        method: "POST",
        cache: "no-store",
      });

      const optData = (await optRes.json()) as { error?: string } & Record<
        string,
        unknown
      >;
      if (!optRes.ok) {
        setFeedback({
          kind: "info",
          text:
            optData.error ||
            "Belum ada Passkey terdaftar. Masuk dengan Google lalu daftar di Pengaturan → Akun Pemilik.",
        });
        return;
      }

      const assertion = await startAuthentication(
        optData as unknown as Parameters<typeof startAuthentication>[0]
      );

      const verifyRes = await fetch("/api/auth/passkey/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assertion),
        cache: "no-store",
      });
      const verifyData = (await verifyRes.json()) as {
        ok?: boolean;
        passkeyTicket?: string;
        error?: string;
      };

      if (!verifyRes.ok || !verifyData.ok || !verifyData.passkeyTicket) {
        setFeedback({
          kind: "error",
          text: verifyData.error || "Verifikasi Passkey gagal. Coba lagi.",
        });
        return;
      }

      const signInRes = await signIn("credentials", {
        passkeyTicket: verifyData.passkeyTicket,
        redirect: false,
      });

      if (!signInRes || signInRes.error) {
        setFeedback({
          kind: "error",
          text: "Sesi gagal dibuat. Silakan masuk dengan Google.",
        });
        return;
      }

      router.push("/");
      router.refresh();
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError" || name === "AbortError") {
        setFeedback({
          kind: "info",
          text: "Pemindaian sidik jari dibatalkan. Kamu tetap bisa masuk dengan Google.",
        });
      } else {
        setFeedback({
          kind: "info",
          text: "Passkey tidak bisa dipakai di perangkat ini. Masuk dengan Google dulu ya.",
        });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2.5 pt-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => void handlePasskeyLogin()}
        className="w-full min-h-[44px] px-5 py-2.5 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-ink font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
      >
        {pending ? (
          <Loader2 className="h-4.5 w-4.5 text-primary animate-spin shrink-0" />
        ) : (
          <Fingerprint className="h-4.5 w-4.5 text-primary shrink-0" />
        )}
        <span>
          {pending
            ? "Memverifikasi Passkey..."
            : "Masuk dengan Sidik Jari / Passkey"}
        </span>
      </button>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className={`rounded-2xl border px-3.5 py-2.5 text-xs text-left leading-snug ${
            feedback.kind === "error"
              ? "border-danger/25 bg-danger/10 text-danger"
              : "border-edge bg-surface-container-low text-ink-secondary"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
