"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Fingerprint,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { toast } from "@/components/ui/Toast";
import { formatIndonesianDateTimeShort } from "@/lib/date-wib";

interface PasskeyItem {
  id: string;
  deviceName: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export default function PasskeySettingsCard() {
  const { state, setFlag, playSfx } = useLab();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [platformReady, setPlatformReady] = useState<boolean | null>(null);
  const [credentials, setCredentials] = useState<PasskeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState("");

  const loadCredentials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/passkey/credentials", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { credentials?: PasskeyItem[] };
        setCredentials(Array.isArray(data.credentials) ? data.credentials : []);
      }
    } catch {
      // Abaikan gangguan jaringan sementara
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCredentials();

    let active = true;
    void (async () => {
      try {
        const { browserSupportsWebAuthn, platformAuthenticatorIsAvailable } =
          await import("@simplewebauthn/browser");
        const isSupported = browserSupportsWebAuthn();
        if (!active) return;
        setSupported(isSupported);
        if (isSupported) {
          const isPlatform = await platformAuthenticatorIsAvailable().catch(
            () => false
          );
          if (active) setPlatformReady(isPlatform);
        } else {
          setPlatformReady(false);
        }
      } catch {
        if (active) {
          setSupported(false);
          setPlatformReady(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [loadCredentials]);

  if (!state.flags.passkeyAuth) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Login Passkey / Sidik Jari
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("passkeyAuth", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  async function handleRegister() {
    if (!supported) {
      toast.info("Browser atau perangkat ini belum mendukung WebAuthn/Passkey.");
      return;
    }

    setRegistering(true);
    try {
      const { startRegistration } = await import("@simplewebauthn/browser");

      const optRes = await fetch("/api/auth/passkey/register/options", {
        method: "POST",
        cache: "no-store",
      });
      const optData = (await optRes.json()) as { error?: string } & Record<
        string,
        unknown
      >;
      if (!optRes.ok) {
        toast.error(optData.error || "Gagal memulai pendaftaran Passkey.");
        return;
      }

      const attestation = await startRegistration(
        optData as unknown as Parameters<typeof startRegistration>[0]
      );

      const verifyRes = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: attestation,
          deviceName: deviceName.trim() || undefined,
        }),
        cache: "no-store",
      });
      const verifyData = (await verifyRes.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!verifyRes.ok || !verifyData.ok) {
        toast.error(verifyData.error || "Verifikasi Passkey gagal.");
        return;
      }

      setDeviceName("");
      playSfx("questWin");
      toast.success("Passkey perangkat ini berhasil terdaftar!");
      await loadCredentials();
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError" || name === "AbortError") {
        toast.info("Pendaftaran sidik jari dibatalkan.");
      } else if (name === "InvalidStateError") {
        toast.info("Perangkat ini sepertinya sudah terdaftar sebagai Passkey.");
      } else {
        toast.error("Tidak dapat mendaftarkan Passkey di browser ini.");
      }
    } finally {
      setRegistering(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/auth/passkey/credentials/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        playSfx("tap");
        toast.info("Passkey perangkat dihapus.");
        setCredentials((prev) => prev.filter((item) => item.id !== id));
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error || "Gagal menghapus Passkey.");
      }
    } catch {
      toast.error("Koneksi gagal saat menghapus Passkey.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Fingerprint className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Login Passkey / Sidik Jari
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Masuk cepat pakai biometrik • SimpleWebAuthn
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          3C Final
        </span>
      </div>

      {/* Status Dukungan Browser */}
      <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <ShieldCheck
            className={`h-4.5 w-4.5 shrink-0 ${
              supported ? "text-success" : "text-warning"
            }`}
          />
          <p className="text-xs text-ink-secondary leading-snug min-w-0 flex-1">
            {supported === null
              ? "Memeriksa dukungan WebAuthn browser..."
              : supported
              ? platformReady
                ? "Browser mendukung Passkey & sensor biometrik perangkat siap."
                : "WebAuthn aktif (bisa pakai PIN / kunci layar / HP via QR)."
              : "Browser ini belum mendukung WebAuthn/Passkey."}
          </p>
        </div>
      </div>

      {/* Form Daftar Perangkat Baru */}
      <div className="space-y-2.5">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-ink">
            Nama Perangkat (opsional)
          </span>
          <input
            type="text"
            maxLength={60}
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Mis. HP Android / Laptop Lubuntu"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-edge bg-surface-container-low text-sm text-ink placeholder:text-ink-muted"
          />
        </label>

        <button
          type="button"
          disabled={registering || supported === false}
          onClick={() => void handleRegister()}
          className="w-full min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {registering ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Fingerprint className="h-4 w-4 shrink-0" />
          )}
          <span>
            {registering
              ? "Menunggu konfirmasi biometrik..."
              : "Daftarkan Passkey Perangkat Ini"}
          </span>
        </button>
      </div>

      {/* Daftar Perangkat Terdaftar */}
      <div className="space-y-2 pt-1 border-t border-edge/60">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          Perangkat Terdaftar ({credentials.length})
        </p>

        {loading ? (
          <p className="text-xs text-ink-muted py-2">Memuat daftar perangkat...</p>
        ) : credentials.length === 0 ? (
          <p className="text-xs text-ink-muted py-2">
            Belum ada Passkey terdaftar. Daftarkan HP atau laptop ini agar bisa
            masuk sekali sentuh dari halaman login.
          </p>
        ) : (
          <ul className="space-y-2">
            {credentials.map((cred) => (
              <li
                key={cred.id}
                className="rounded-xl border border-edge bg-surface-container-low px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Smartphone className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-ink truncate">
                      {cred.deviceName}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-success shrink-0" />
                      <span className="truncate">
                        {cred.lastUsedAt
                          ? `Dipakai ${formatIndonesianDateTimeShort(new Date(cred.lastUsedAt))} WIB`
                          : `Daftar ${formatIndonesianDateTimeShort(new Date(cred.createdAt))} WIB`}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={deletingId === cred.id}
                  aria-label={`Hapus Passkey ${cred.deviceName}`}
                  onClick={() => void handleDelete(cred.id)}
                  className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer disabled:opacity-45 shrink-0"
                >
                  {deletingId === cred.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
