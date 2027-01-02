"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Bell,
  ChevronRight,
  Clock,
  CloudSun,
  Download,
  FlaskConical,
  GraduationCap,
  LocateFixed,
  LogOut,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useLab } from "@/components/lab/LabProvider";
import { ThemeStudioCard } from "@/components/lab/ThemeStudioCard";
import PasskeySettingsCard from "@/components/lab/PasskeySettingsCard";
import {
  sendTestTelegramAction,
  signOutOwnerAction,
  updateNotificationScheduleAction,
  updateProfileSettingsAction,
} from "@/server/actions/system.actions";
import { upsertSubjectAction } from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";

export interface SettingsProfile {
  email: string;
  name: string;
  kkmDefault: number;
  expenseLimitPct: number;
  savingsTargetPct: number;
  telegramChatId: string | null;
  telegramEnabled: boolean;
  pushEnabled: boolean;
  themePreference: "light" | "dark" | "system";
}

export type ScheduleSlotTypeValue =
  | "MORNING_BRIEFING"
  | "AFTERNOON_CHECKIN"
  | "EVENING_HABIT"
  | "WEEKLY_WRAP";

export interface SettingsScheduleSlot {
  id: string;
  slotType: ScheduleSlotTypeValue;
  label: string;
  timeWib: string;
  dayOfWeek: number | null;
  isEnabled: boolean;
}

export interface SettingsSubject {
  id: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
}

interface SettingsClientViewProps {
  profile: SettingsProfile;
  schedules: SettingsScheduleSlot[];
  subjects: SettingsSubject[];
  vapidPublicKey: string;
}

const WEEKDAY_NAMES = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 7, label: "Minggu" },
] as const;

const SLOT_PREVIEW_COPY: Record<ScheduleSlotTypeValue, string> = {
  MORNING_BRIEFING:
    "Briefing Pagi • Jadwal hari ini: 07:15–08:45 Matematika. Tugas mendesak: 1 PR jatuh tempo hari ini. Habit hari ini (2): Minum Air, Baca 10 Menit.",
  AFTERNOON_CHECKIN:
    "Sore! Ada PR baru dari sekolah hari ini? Jajan hari ini belum tercatat—yuk catat kilat bareng Lumo!",
  EVENING_HABIT:
    "Malam! Masih ada 1 habit yang tersisa (Minum Air). Yuk centang pelan-pelan sebelum tidur.",
  WEEKLY_WRAP:
    "Rapor Mingguan Lumo terbit! Yuk intip evaluasi jujur dan 1–2 langkah praktis untuk minggu depan.",
};

const SLOT_DISPLAY_LABELS: Partial<Record<ScheduleSlotTypeValue, string>> = {
  MORNING_BRIEFING: "Briefing Pagi (Jadwal & PR)",
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replaceAll("-", "+").replaceAll("_", "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SettingsClientView({
  profile,
  schedules,
  subjects,
  vapidPublicKey,
}: SettingsClientViewProps) {
  const { setTheme } = useTheme();
  const { state: labState, setFlag, setWeatherLocation, playSfx } = useLab();
  const [locating, setLocating] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Profile form state (controlled form fields)
  const [name, setName] = useState(profile.name);
  const [themePref, setThemePref] = useState<"light" | "dark" | "system">(
    profile.themePreference
  );
  const [expenseLimitPct, setExpenseLimitPct] = useState(
    profile.expenseLimitPct
  );
  const [telegramChatId, setTelegramChatId] = useState(
    profile.telegramChatId ?? ""
  );
  const [telegramEnabled, setTelegramEnabled] = useState(
    profile.telegramEnabled
  );
  const [pushEnabled, setPushEnabled] = useState(profile.pushEnabled);

  // Schedule preview selector
  const [previewSlot, setPreviewSlot] =
    useState<ScheduleSlotTypeValue>("MORNING_BRIEFING");

  // Optional subject target inline edits keyed by subjectId
  const [targetEdits, setTargetEdits] = useState<Record<string, string>>({});

  const savingsTargetPct = 100 - expenseLimitPct;

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setTheme(themePref);
      const res = await updateProfileSettingsAction({
        name: name.trim() || "Fauzan",
        kkmDefault: profile.kkmDefault,
        expenseLimitPct,
        savingsTargetPct,
        telegramChatId: telegramChatId.trim() || null,
        telegramEnabled,
        pushEnabled,
        themePreference: themePref,
      });

      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function handleSlotChange(
    slot: SettingsScheduleSlot,
    patch: Partial<{ timeWib: string; dayOfWeek: number | null; isEnabled: boolean }>
  ) {
    startTransition(async () => {
      const res = await updateNotificationScheduleAction({
        slotType: slot.slotType,
        timeWib: patch.timeWib ?? slot.timeWib,
        dayOfWeek:
          patch.dayOfWeek !== undefined ? patch.dayOfWeek : slot.dayOfWeek,
        isEnabled: patch.isEnabled ?? slot.isEnabled,
      });

      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  async function handleEnableDevicePush() {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      toast.error("Browser ini belum mendukung Service Worker.");
      return;
    }
    if (!vapidPublicKey) {
      toast.error("NEXT_PUBLIC_VAPID_PUBLIC_KEY belum diatur di server.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Izin notifikasi ditolak di browser.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const sub =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) {
        toast.error("Gagal mendaftarkan perangkat ke server.");
        return;
      }
      toast.success("Perangkat aktif menerima Web Push Lumo!");
    } catch {
      toast.error("Gagal mengaktifkan Web Push di perangkat ini.");
    }
  }

  async function handleDisableDevicePush() {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      if (!sub) {
        toast.info("Perangkat ini belum terdaftar Web Push.");
        return;
      }
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
      toast.success("Langganan Web Push perangkat ini dimatikan.");
    } catch {
      toast.error("Gagal menonaktifkan Web Push.");
    }
  }

  function handleSendTestTelegram() {
    startTransition(async () => {
      const res = await sendTestTelegramAction();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function handleSaveSubjectTarget(sub: SettingsSubject) {
    const raw =
      targetEdits[sub.id] !== undefined
        ? targetEdits[sub.id]
        : sub.targetGrade !== null
        ? String(sub.targetGrade)
        : "";
    const trimmed = raw.trim();
    const parsedTarget = trimmed === "" ? null : Number(trimmed);

    if (
      parsedTarget !== null &&
      (Number.isNaN(parsedTarget) || parsedTarget < 0 || parsedTarget > 100)
    ) {
      toast.error("Target nilai harus 0–100 atau dikosongkan.");
      return;
    }

    startTransition(async () => {
      const res = await upsertSubjectAction({
        id: sub.id,
        name: sub.name,
        colorTag: sub.colorTag,
        targetGrade: parsedTarget,
      });
      if (res.success) toast.success(`Target ${sub.name} disimpan.`);
      else toast.error(res.message);
    });
  }

  function handleUseCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.info("Browser ini belum mendukung deteksi lokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setWeatherLocation({
          label: "Lokasi Saat Ini",
          lat: Number(pos.coords.latitude.toFixed(4)),
          lon: Number(pos.coords.longitude.toFixed(4)),
        });
        playSfx("toggle");
        toast.success("Lokasi cuaca saat ini diperbarui!");
      },
      () => {
        setLocating(false);
        toast.info(
          "Izin lokasi ditolak. Latar langit tetap mengikuti waktu WIB ya."
        );
      },
      { timeout: 6000, maximumAge: 600_000 }
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Profil, Tema & Target Utama */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <User className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Profil, Tema &amp; Rasio 80/20
          </h2>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-secondary">
            Nama Panggilan
          </label>
          <input
            type="text"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
          />
        </div>

        {/* Theme Preference */}
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-ink-secondary">Tema Tampilan</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: "light", label: "Terang" },
                  { value: "dark", label: "Gelap" },
                  { value: "system", label: "Sistem" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setThemePref(opt.value);
                    setTheme(opt.value);
                  }}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    themePref === opt.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-edge bg-surface-container-low text-ink-secondary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <ThemeStudioCard embedded />
        </div>

        {/* Linked 80/20 Ratio */}
        <div className="rounded-2xl border border-edge bg-surface-container-low p-3.5 space-y-2">
          <div className="min-w-0 flex-1 flex flex-row items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-semibold text-ink truncate">
              Batas Jajan: {expenseLimitPct}%
            </span>
            <span className="font-semibold text-success shrink-0">
              Target Tabungan: {savingsTargetPct}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={95}
            step={5}
            value={expenseLimitPct}
            onChange={(e) => setExpenseLimitPct(Number(e.target.value))}
            aria-label="Rasio batas jajan vs tabungan"
            className="w-full min-h-[44px] accent-primary cursor-pointer"
          />
        </div>

        {/* 3. Kanal Notifikasi (Telegram & Push toggle inside profile save) */}
        <div className="space-y-3 pt-2 border-t border-edge/70">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary shrink-0" />
            <h3 className="text-sm font-bold text-ink">
              Kanal Notifikasi (Web Push &amp; Telegram)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEnableDevicePush}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Aktifkan Push Perangkat Ini
            </button>
            <button
              type="button"
              onClick={handleDisableDevicePush}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-medium text-ink-secondary cursor-pointer"
            >
              Matikan Perangkat Ini
            </button>
            <button
              type="button"
              onClick={() => setPushEnabled((p) => !p)}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold cursor-pointer ${
                pushEnabled
                  ? "border-success bg-success/10 text-success"
                  : "border-edge bg-surface-container-low text-ink-muted"
              }`}
            >
              Web Push: {pushEnabled ? "Aktif" : "Mati"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={40}
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder="Telegram Chat ID (mis. 123456789)"
              className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTelegramEnabled((t) => !t)}
                className={`min-h-[44px] flex-1 px-3 rounded-2xl border text-xs font-semibold cursor-pointer ${
                  telegramEnabled
                    ? "border-success bg-success/10 text-success"
                    : "border-edge bg-surface-container-low text-ink-muted"
                }`}
              >
                Telegram: {telegramEnabled ? "Aktif" : "Mati"}
              </button>
              <button
                type="button"
                onClick={handleSendTestTelegram}
                disabled={isPending}
                className="min-h-[44px] px-3.5 rounded-2xl border border-primary/40 bg-primary/10 text-primary text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="h-3.5 w-3.5 shrink-0" />
                <span>Tes Telegram</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Menyimpan..." : "Simpan Pengaturan Utama"}
        </button>
      </form>

      {/* 2. Jadwal Pengingat Fleksibel + Live Preview */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Jadwal Pengingat Fleksibel (WIB)
          </h2>
        </div>

        <ul className="space-y-2.5">
          {schedules.map((slot) => (
            <li
              key={slot.id}
              onClick={() => setPreviewSlot(slot.slotType)}
              className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink min-w-0 flex-1 truncate">
                  {SLOT_DISPLAY_LABELS[slot.slotType] ?? slot.label}
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSlotChange(slot, { isEnabled: !slot.isEnabled });
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 ${
                    slot.isEnabled
                      ? "border-success bg-success/10 text-success"
                      : "border-edge bg-card text-ink-muted"
                  }`}
                >
                  {slot.isEnabled ? "Aktif" : "Mati"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {slot.slotType === "WEEKLY_WRAP" && (
                  <select
                    value={slot.dayOfWeek ?? 7}
                    disabled={isPending}
                    onChange={(e) =>
                      handleSlotChange(slot, {
                        dayOfWeek: Number(e.target.value),
                      })
                    }
                    className="min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs text-ink"
                  >
                    {WEEKDAY_NAMES.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="time"
                  defaultValue={slot.timeWib}
                  disabled={isPending}
                  onBlur={(e) => {
                    if (e.target.value && e.target.value !== slot.timeWib) {
                      handleSlotChange(slot, { timeWib: e.target.value });
                    }
                  }}
                  className="min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs text-ink tabular-nums"
                />
              </div>
            </li>
          ))}
        </ul>

        {/* Live Lumo Message Preview */}
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Pratinjau Pesan Lumo</span>
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">
            &ldquo;{SLOT_PREVIEW_COPY[previewSlot]}&rdquo;
          </p>
        </div>
      </section>

      {/* 4. Target Nilai Mapel Opsional */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-accent-amber shrink-0" />
            <h2 className="text-base font-bold text-ink">
              Target Nilai Mapel (Opsional)
            </h2>
          </div>

          <ul className="space-y-2">
            {subjects.map((sub) => {
              const currentVal =
                targetEdits[sub.id] !== undefined
                  ? targetEdits[sub.id]
                  : sub.targetGrade !== null
                  ? String(sub.targetGrade)
                  : "";

              return (
                <li
                  key={sub.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-edge bg-surface-container-low px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: sub.colorTag }}
                    />
                    <span className="text-xs font-semibold text-ink leading-snug">
                      {sub.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={currentVal}
                      onChange={(e) =>
                        setTargetEdits((prev) => ({
                          ...prev,
                          [sub.id]: e.target.value,
                        }))
                      }
                      placeholder="Target"
                      className="w-20 min-h-[44px] rounded-xl border border-edge bg-card px-2.5 text-xs text-ink tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSaveSubjectTarget(sub)}
                      className="min-h-[44px] px-3 rounded-xl bg-card border border-edge hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 5. Cadangkan Data (JSON & CSV) */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Download className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink">Cadangkan Data</h2>
            <p className="text-xs text-ink-muted">
              Berkas CSV berformat UTF-8 sehingga rapi saat dibuka di Excel.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a
            href="/api/export?type=json"
            download
            className="min-h-[44px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-2 transition-colors"
          >
            <Download className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">Backup Lengkap (JSON)</span>
          </a>
          <a
            href="/api/export?type=finance_csv"
            download
            className="min-h-[44px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-2 transition-colors"
          >
            <Download className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">Keuangan (CSV)</span>
          </a>
          <a
            href="/api/export?type=tasks_csv"
            download
            className="min-h-[44px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-2 transition-colors"
          >
            <Download className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">Tugas (CSV)</span>
          </a>
          <a
            href="/api/export?type=grades_csv"
            download
            className="min-h-[44px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-2 transition-colors"
          >
            <Download className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">Nilai (CSV)</span>
          </a>
        </div>
      </section>

      {/* 5b. Langit & Cuaca Real-Time (Lokasi Saat Ini Saja) */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <CloudSun className="h-5 w-5 text-accent-amber shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-ink truncate">
                Langit &amp; Cuaca Real-Time
              </h2>
              <p className="text-xs text-ink-muted truncate">
                {labState.weatherLocation
                  ? `${labState.weatherLocation.label} · Open-Meteo`
                  : "Mode jam WIB (izin lokasi belum aktif)"}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={labState.flags.weatherSky}
            aria-label="Aktifkan atmosfer langit dan cuaca"
            onClick={() => {
              const next = !labState.flags.weatherSky;
              setFlag("weatherSky", next);
              if (next) playSfx("toggle");
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer shrink-0"
          >
            <span
              className={`block w-11 h-6 rounded-full transition-colors ${
                labState.flags.weatherSky ? "bg-primary" : "bg-edge"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                  labState.flags.weatherSky ? "translate-x-5.5" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={handleUseCurrentLocation}
            className="flex-1 min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4 text-primary shrink-0" />
            <span>
              {locating
                ? "Mencari lokasi..."
                : labState.weatherLocation
                ? "Perbarui Lokasi Saat Ini"
                : "Aktifkan Cuaca Lokal"}
            </span>
          </button>

          {labState.weatherLocation && (
            <button
              type="button"
              onClick={() => {
                setWeatherLocation(null);
                playSfx("tap");
                toast.info("Izin lokal dihapus. Langit kembali ke mode WIB.");
              }}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary cursor-pointer whitespace-nowrap"
            >
              Hapus Izin Lokal
            </button>
          )}
        </div>
      </section>

      {/* 5c. Pintasan Lumo Wrapped & Lab Eksperimen */}
      <div className="space-y-2.5">
        <Link
          href="/rapor#wrapped"
          className="rounded-3xl border border-edge bg-card hover:bg-surface-container-low p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Sparkles className="h-5 w-5 text-accent-amber shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-ink truncate">
                Lumo Wrapped Bulanan
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Rekap bulanan &amp; ekspor poster HD PNG
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
        </Link>

        <Link
          href="/lab"
          className="rounded-3xl border border-edge bg-card hover:bg-surface-container-low p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <FlaskConical className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-ink truncate">
                Lab Eksperimen Lumo
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Sound Studio, Kamar Lumo, Flashcard &amp; Heatmap 365 hari
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
        </Link>
      </div>

      {/* 6. Akun, Passkey & Sesi */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-success shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-ink">Akun Pemilik</h2>
            <p className="text-xs text-ink-secondary truncate">{profile.email}</p>
          </div>
        </div>

        <PasskeySettingsCard embedded />

        <div className="pt-2 border-t border-edge/70">
          <form action={signOutOwnerAction}>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-full border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Keluar dari Akun</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
