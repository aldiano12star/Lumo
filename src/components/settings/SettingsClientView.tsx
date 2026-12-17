"use client";

import { useState, useTransition } from "react";
import {
  Bell,
  Clock,
  GraduationCap,
  LogOut,
  Newspaper,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  deleteNewsTopicAction,
  sendTestTelegramAction,
  signOutOwnerAction,
  updateNotificationScheduleAction,
  updateProfileSettingsAction,
  upsertNewsTopicAction,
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

export interface SettingsNewsTopic {
  id: string;
  name: string;
  keywords: string;
  isActive: boolean;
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
  topics: SettingsNewsTopic[];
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
    "Pagi! Kabar harian udah rapi kubawain, dan ada 2 tugas terdekat yang perlu kita pantau hari ini.",
  AFTERNOON_CHECKIN:
    "Sore! Ada PR baru dari sekolah hari ini? Jajan hari ini belum tercatat—yuk catat kilat bareng Lumo!",
  EVENING_HABIT:
    "Malam! Masih ada 1 habit yang tersisa (Minum Air). Yuk centang pelan-pelan sebelum tidur.",
  WEEKLY_WRAP:
    "Rapor Mingguan Lumo terbit! Yuk intip evaluasi jujur dan 1–2 langkah praktis untuk minggu depan.",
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
  topics,
  subjects,
  vapidPublicKey,
}: SettingsClientViewProps) {
  const { setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();

  // Profile form state (controlled form fields)
  const [name, setName] = useState(profile.name);
  const [themePref, setThemePref] = useState<"light" | "dark" | "system">(
    profile.themePreference
  );
  const [kkmDefault, setKkmDefault] = useState(String(profile.kkmDefault));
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

  // New topic inputs
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicKeywords, setNewTopicKeywords] = useState("");

  // Optional subject target inline edits keyed by subjectId
  const [targetEdits, setTargetEdits] = useState<Record<string, string>>({});

  const savingsTargetPct = 100 - expenseLimitPct;

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setTheme(themePref);
      const res = await updateProfileSettingsAction({
        name: name.trim() || "Fauzan",
        kkmDefault: Number(kkmDefault) || 75,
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

  function handleAddTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newTopicName.trim() || !newTopicKeywords.trim()) return;

    startTransition(async () => {
      const res = await upsertNewsTopicAction({
        name: newTopicName.trim(),
        keywords: newTopicKeywords.trim(),
        isActive: true,
      });

      if (res.success) {
        toast.success(res.message);
        setNewTopicName("");
        setNewTopicKeywords("");
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleToggleTopic(topic: SettingsNewsTopic) {
    startTransition(async () => {
      const res = await upsertNewsTopicAction({
        id: topic.id,
        name: topic.name,
        keywords: topic.keywords,
        isActive: !topic.isActive,
      });
      if (!res.success) toast.error(res.message);
    });
  }

  function handleDeleteTopic(id: string) {
    startTransition(async () => {
      const res = await deleteNewsTopicAction(id);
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-secondary">
              KKM Umum Sekolah
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={kkmDefault}
              onChange={(e) => setKkmDefault(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
            />
          </div>
        </div>

        {/* Theme Preference */}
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
                  {slot.label}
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

      {/* 4. Topik Kabar Pagi & Target Nilai Mapel */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink">Topik Kabar Pagi</h2>
        </div>

        <form onSubmit={handleAddTopic} className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={60}
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
              placeholder="Nama topik (mis. Sains & Antariksa)"
              className="min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-xs text-ink"
            />
            <input
              type="text"
              maxLength={200}
              value={newTopicKeywords}
              onChange={(e) => setNewTopicKeywords(e.target.value)}
              placeholder="Kata kunci pencarian..."
              className="min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-xs text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-primary shrink-0" />
            <span>Tambah Topik</span>
          </button>
        </form>

        <ul className="divide-y divide-edge/70">
          {topics.map((topic) => (
            <li
              key={topic.id}
              className="py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-semibold text-ink truncate">
                  {topic.name}
                </p>
                <p className="text-[11px] text-ink-muted truncate">
                  {topic.keywords}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleTopic(topic)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    topic.isActive
                      ? "border-success bg-success/10 text-success"
                      : "border-edge bg-surface-container-low text-ink-muted"
                  }`}
                >
                  {topic.isActive ? "Aktif" : "Mati"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTopic(topic.id)}
                  aria-label={`Hapus topik ${topic.name}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {/* Target Nilai Mapel Opsional */}
        <div className="pt-3 border-t border-edge/70 space-y-2.5">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-accent-amber shrink-0" />
            <h3 className="text-sm font-bold text-ink">
              Target Nilai Mapel (Opsional)
            </h3>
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
                    <span className="text-xs font-semibold text-ink truncate">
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

      {/* 5. Akun & Sesi */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-success shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-ink">Akun Pemilik</h2>
            <p className="text-xs text-ink-secondary truncate">{profile.email}</p>
          </div>
        </div>

        <form action={signOutOwnerAction}>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-full border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Keluar dari Akun</span>
          </button>
        </form>
      </section>
    </div>
  );
}
