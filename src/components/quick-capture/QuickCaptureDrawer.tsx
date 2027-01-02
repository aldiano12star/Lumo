"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  Mic,
  MicOff,
  Receipt,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";

// Lazy load OCR panel only when user switches to "Scan Struk" tab (0 KB on initial mic/text load)
const ReceiptOcrCard = dynamic(() => import("@/components/lab/ReceiptOcrCard"), {
  ssr: false,
  loading: () => (
    <div className="py-10 text-center text-xs text-ink-muted">
      Menyiapkan pemindai struk...
    </div>
  ),
});
import { CenterModal } from "@/components/ui/CenterModal";
import type { QuickCaptureCommitPayload } from "@/lib/validations/quickCapture.schema";
import {
  commitQuickCaptureAction,
  parseQuickCaptureAction,
  undoQuickCaptureAction,
  type ParsedQuickCaptureResult,
} from "@/server/actions/quick-capture.actions";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import { VoiceWaveform } from "@/components/quick-capture/VoiceWaveform";
import { useLab } from "@/components/lab/LabProvider";
import { mergeSpeechTranscript } from "@/lib/quick-capture-voice";
import { triggerHaptic } from "@/lib/haptics";
import { toast } from "@/components/ui/Toast";

export interface QuickCaptureSubject {
  id: string;
  name: string;
  colorTag: string;
}

interface QuickCaptureDrawerProps {
  isOpen: boolean;
  subjects: QuickCaptureSubject[];
  initialMode?: "voice" | "ocr";
  onClose: () => void;
}

// Minimal Web Speech API types (not included in default TS DOM lib)
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function mapSpeechError(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Izin mikrofon ditolak. Aktifkan izin mic di pengaturan browser atau ketik langsung di bawah.";
    case "no-speech":
      return "Suara belum terdengar. Coba dekatkan sedikit lalu bicara lagi.";
    case "audio-capture":
      return "Mikrofon tidak ditemukan atau sedang dipakai aplikasi lain.";
    case "network":
      return "Koneksi untuk pengenalan suara bermasalah. Coba lagi atau ketik manual.";
    case "aborted":
      return "Rekaman suara terhenti oleh sistem. Ketuk mikrofon lagi atau ketik manual.";
    default:
      return "Dikte suara terhenti. Kamu bisa coba lagi atau lanjut ketik manual.";
  }
}

const WALLET_LABELS: Record<"CASH" | "EWALLET" | "SAVINGS", string> = {
  CASH: "Tunai",
  EWALLET: "E-Wallet",
  SAVINGS: "Tabungan",
};

const TXN_TYPE_LABELS: Record<"EXPENSE" | "INCOME" | "TRANSFER", string> = {
  EXPENSE: "Keluar",
  INCOME: "Masuk",
  TRANSFER: "Transfer",
};

export function QuickCaptureDrawer({
  isOpen,
  subjects,
  initialMode = "voice",
  onClose,
}: QuickCaptureDrawerProps) {
  const { suspendBgmForRecording, resumeBgmAfterRecording } = useLab();
  const [captureMode, setCaptureMode] = useState<"voice" | "ocr">(initialMode);
  const [step, setStep] = useState<"input" | "preview">("input");
  const [rawText, setRawText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voicePulseKey, setVoicePulseKey] = useState(0);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);

  const [draft, setDraft] = useState<QuickCaptureCommitPayload | null>(null);
  const [habitLookup, setHabitLookup] = useState<
    Record<string, { title: string; unitLabel: string | null }>
  >({});
  const [taskLookup, setTaskLookup] = useState<
    Record<string, { title: string; subject: string | null }>
  >({});

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isListeningRef = useRef(false);
  const didSuspendBgmRef = useRef(false);
  const userStoppedRef = useRef(false);
  const baseTextAtStartRef = useRef("");
  const finalSessionTextRef = useRef("");
  const lastParsedCacheRef = useRef<{
    normalizedText: string;
    data: ParsedQuickCaptureResult;
  } | null>(null);
  const [parseStageLabel, setParseStageLabel] = useState("Membaca catatanmu...");

  const [isParsing, startParseTransition] = useTransition();
  const [isCommitting, startCommitTransition] = useTransition();

  useEffect(() => {
    if (!isParsing) {
      setParseStageLabel("Membaca catatanmu...");
      return;
    }
    const timer = setTimeout(() => {
      setParseStageLabel("Memilah tugas, habit & jajan...");
    }, 1500);
    return () => clearTimeout(timer);
  }, [isParsing]);

  useEffect(() => {
    setIsSpeechSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  const releaseBgmIfSuspended = useCallback(() => {
    if (didSuspendBgmRef.current) {
      didSuspendBgmRef.current = false;
      resumeBgmAfterRecording();
    }
  }, [resumeBgmAfterRecording]);

  const stopRecognition = useCallback(
    (abort = false) => {
      userStoppedRef.current = true;
      isListeningRef.current = false;
      setIsListening(false);
      setIsSpeaking(false);
      setInterimText("");
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (rec) {
        rec.onaudiostart = null;
        rec.onsoundstart = null;
        rec.onspeechstart = null;
        rec.onspeechend = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          if (abort) rec.abort();
          else rec.stop();
        } catch {
          // Ignore already-stopped recognition errors
        }
      }
      releaseBgmIfSuspended();
    },
    [releaseBgmIfSuspended]
  );

  // Clean up mic when closing or unmounting
  useEffect(() => {
    if (!isOpen) {
      stopRecognition(true);
    }
    return () => {
      stopRecognition(true);
    };
  }, [isOpen, stopRecognition]);

  if (!isOpen) return null;

  const totalDraftItems = draft
    ? draft.transactions.length +
      draft.tasks.length +
      draft.completeTasks.length +
      draft.habitUpdates.length
    : 0;

  function toggleListening() {
    if (isListeningRef.current) {
      stopRecognition(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsSpeechSupported(false);
      return;
    }

    setSpeechError(null);
    setInterimText("");
    setIsSpeaking(false);
    userStoppedRef.current = false;
    baseTextAtStartRef.current = rawText.trim();
    finalSessionTextRef.current = "";

    // Pause BGM BEFORE opening SpeechRecognition so Android AudioFocus stays clean
    if (!didSuspendBgmRef.current) {
      didSuspendBgmRef.current = true;
      suspendBgmForRecording();
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "id-ID";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onaudiostart = () => {
        setVoicePulseKey((k) => k + 1);
      };

      recognition.onsoundstart = () => {
        setIsSpeaking(true);
        setVoicePulseKey((k) => k + 1);
      };

      recognition.onspeechstart = () => {
        setIsSpeaking(true);
        setVoicePulseKey((k) => k + 1);
      };

      recognition.onspeechend = () => {
        setIsSpeaking(false);
      };

      recognition.onresult = (event) => {
        let sessionFinal = "";
        let interimChunk = "";

        // Reconstruct cleanly from index 0 so Android Chrome updates never duplicate or drop text
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript?.trim() ?? "";
          if (!text) continue;
          if (result.isFinal) {
            sessionFinal = mergeSpeechTranscript(sessionFinal, text);
          } else {
            interimChunk = mergeSpeechTranscript(interimChunk, text);
          }
        }

        finalSessionTextRef.current = sessionFinal;
        setRawText(
          mergeSpeechTranscript(baseTextAtStartRef.current, sessionFinal)
        );
        setInterimText(interimChunk);
        setIsSpeaking(true);
        setVoicePulseKey((k) => k + 1);
      };

      recognition.onerror = (event) => {
        if (event.error === "aborted" && userStoppedRef.current) {
          return;
        }
        setSpeechError(mapSpeechError(event.error));
        stopRecognition(true);
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        setIsListening(false);
        setIsSpeaking(false);
        setInterimText("");
        recognitionRef.current = null;
        releaseBgmIfSuspended();
      };

      recognitionRef.current = recognition;
      isListeningRef.current = true;
      setIsListening(true);
      recognition.start();
    } catch {
      setSpeechError(
        "Tidak dapat memulai mikrofon. Pastikan izin mic aktif atau ketik langsung."
      );
      stopRecognition(true);
    }
  }

  function applyParsedResult(data: ParsedQuickCaptureResult) {
    const nextHabitLookup: Record<
      string,
      { title: string; unitLabel: string | null }
    > = {};
    for (const h of data.habits) {
      nextHabitLookup[h.id] = { title: h.title, unitLabel: h.unitLabel };
    }
    const nextTaskLookup: Record<
      string,
      { title: string; subject: string | null }
    > = {};
    for (const t of data.activeTasks) {
      nextTaskLookup[t.id] = { title: t.title, subject: t.subject };
    }

    setHabitLookup(nextHabitLookup);
    setTaskLookup(nextTaskLookup);
    setDraft(data.draft);
    setStep("preview");
  }

  function handleParse() {
    stopRecognition(false);
    const trimmed = rawText.trim();
    if (trimmed.length < 2) {
      toast.error("Bicara atau ketik minimal 2 karakter dulu ya.");
      return;
    }

    // 0 ms / 0 token instant cache for identical text
    const normalized = trimmed.replace(/\s+/g, " ").toLowerCase();
    if (lastParsedCacheRef.current?.normalizedText === normalized) {
      applyParsedResult(lastParsedCacheRef.current.data);
      return;
    }

    startParseTransition(async () => {
      const res = await parseQuickCaptureAction({ text: trimmed });
      if (res.success && res.data) {
        lastParsedCacheRef.current = {
          normalizedText: normalized,
          data: res.data,
        };
        applyParsedResult(res.data);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleCommitAll() {
    if (!draft || totalDraftItems === 0) return;

    startCommitTransition(async () => {
      const res = await commitQuickCaptureAction(draft);
      if (res.success && res.data) {
        triggerHaptic("success");
        lastParsedCacheRef.current = null;
        const undoPayload = res.data.undo;
        toast.success(res.message, undefined, 7000, {
          label: "Urungkan",
          onClick: () => {
            void undoQuickCaptureAction(undoPayload).then((undoRes) => {
              if (undoRes.success) {
                toast.info(undoRes.message);
              } else {
                toast.error(undoRes.message);
              }
            });
          },
        });
        setDraft(null);
        setRawText("");
        setStep("input");
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleClose() {
    stopRecognition(true);
    onClose();
  }

  return (
    <CenterModal
      isOpen={isOpen}
      title="Quick Capture"
      onClose={handleClose}
      closeLabel="Tutup Quick Capture"
      maxWidthClass="max-w-lg"
      headerIcon={<Sparkles className="h-5 w-5 text-primary shrink-0" />}
    >
      {/* 2-Mode Switcher: Voice/Text vs Lazy Receipt OCR */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-container-low p-1 border border-edge mb-4">
        <button
          type="button"
          aria-pressed={captureMode === "voice"}
          onClick={() => setCaptureMode("voice")}
          className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            captureMode === "voice"
              ? "bg-card text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Mic className="h-4 w-4 text-primary shrink-0" />
          <span>Catat Cepat</span>
        </button>
        <button
          type="button"
          aria-pressed={captureMode === "ocr"}
          onClick={() => {
            stopRecognition(true);
            setCaptureMode("ocr");
          }}
          className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            captureMode === "ocr"
              ? "bg-card text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Receipt className="h-4 w-4 text-primary shrink-0" />
          <span>Scan Struk</span>
        </button>
      </div>

      {captureMode === "ocr" ? (
        <ReceiptOcrCard embedded onCloseDrawer={handleClose} />
      ) : step === "input" ? (
          <div className="space-y-4">
            {/* Mic Button Focal Area */}
            <div className="flex flex-col items-center gap-2.5 pt-1 pb-1">
              <LumoAvatar
                expression={
                  isParsing
                    ? "THINKING"
                    : isListening
                    ? "LISTENING"
                    : "IDLE"
                }
                size={56}
              />
              <div className="relative flex items-center justify-center">
                {isListening && (
                  <span
                    aria-hidden="true"
                    className="absolute h-20 w-20 rounded-full bg-primary/25 motion-safe:animate-ping"
                  />
                )}
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={!isSpeechSupported || isParsing}
                  aria-pressed={isListening}
                  aria-label={
                    isListening
                      ? "Berhenti merekam suara"
                      : "Mulai bicara dengan mikrofon"
                  }
                  className={`relative z-10 h-20 w-20 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isListening
                      ? "bg-danger text-primary-foreground"
                      : "bg-primary text-primary-foreground hover:bg-primary-hover"
                  }`}
                >
                  {isSpeechSupported ? (
                    <Mic className="h-8 w-8 shrink-0" />
                  ) : (
                    <MicOff className="h-8 w-8 shrink-0" />
                  )}
                </button>
              </div>

              <VoiceWaveform
                isActive={isListening}
                isSpeaking={isSpeaking}
                pulseKey={voicePulseKey}
              />

              <p
                aria-live="polite"
                className="text-xs font-medium text-ink-secondary text-center min-h-[1rem]"
              >
                {!isSpeechSupported
                  ? "Dikte suara belum didukung di browser ini. Kamu bisa ketik langsung di bawah."
                  : isListening
                  ? "Mendengarkan… ketuk untuk berhenti"
                  : "Ketuk mikrofon untuk mulai bicara"}
              </p>

              {speechError && (
                <p
                  role="alert"
                  className="text-xs text-danger bg-danger/10 border border-danger/25 rounded-2xl px-3.5 py-2 text-center leading-relaxed"
                >
                  {speechError}
                </p>
              )}
            </div>

            {/* Editable Transcript (Layer 1 Preview) */}
            <div className="space-y-1.5">
              <label
                htmlFor="quick-capture-transcript"
                className="text-xs font-semibold text-ink-secondary block"
              >
                Transkrip atau ketik catatan
              </label>
              <textarea
                id="quick-capture-transcript"
                rows={3}
                maxLength={1000}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Ucapkan atau ketik catatanmu di sini..."
                className="w-full rounded-2xl border border-edge bg-surface-container-low px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary resize-none"
              />
              {interimText && (
                <p className="text-xs text-ink-muted italic px-1 truncate">
                  Mendengar: {interimText}…
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleParse}
              disabled={isParsing || rawText.trim().length < 2}
              className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{isParsing ? parseStageLabel : "Pilah dengan Lumo"}</span>
            </button>
          </div>
        ) : (
          /* Layer 2: Structured Preview & Edit */
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep("input")}
                className="min-h-[44px] pr-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>Kembali &amp; Edit Teks</span>
              </button>
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                {totalDraftItems} item
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-surface-container-low border border-edge/70 p-3">
              <LumoAvatar
                expression={totalDraftItems > 0 ? "HAPPY" : "IDLE"}
                size={46}
              />
              <p className="text-xs text-ink-secondary leading-relaxed min-w-0 flex-1">
                {totalDraftItems > 0
                  ? "Cek atau ubah detail di bawah sebelum disimpan sekaligus."
                  : "Belum ada transaksi, tugas, atau habit yang terdeteksi. Coba perjelas kalimatmu."}
              </p>
            </div>

            {draft && totalDraftItems > 0 && (
              <div className="space-y-2.5">
                {/* New Transactions */}
                {draft.transactions.map((txn, idx) => (
                  <div
                    key={`txn-${idx}`}
                    className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Wallet className="h-4 w-4 text-primary shrink-0" />
                        <span className="text-xs font-bold text-ink truncate">
                          Transaksi • {TXN_TYPE_LABELS[txn.type]}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  transactions: d.transactions.filter(
                                    (_, i) => i !== idx
                                  ),
                                }
                              : null
                          )
                        }
                        aria-label="Hapus draf transaksi"
                        className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        aria-label="Nominal transaksi"
                        value={txn.amount}
                        onChange={(e) => {
                          const val = Math.max(
                            1,
                            Number.parseInt(e.target.value, 10) || 0
                          );
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  transactions: d.transactions.map((item, i) =>
                                    i === idx ? { ...item, amount: val } : item
                                  ),
                                }
                              : null
                          );
                        }}
                        className="min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs font-semibold text-ink tabular-nums"
                      />
                      <select
                        aria-label="Pilih kantong transaksi"
                        value={
                          (txn.type === "INCOME"
                            ? txn.toWalletType
                            : txn.fromWalletType) ?? "CASH"
                        }
                        onChange={(e) => {
                          const nextWallet = e.target.value as
                            | "CASH"
                            | "EWALLET"
                            | "SAVINGS";
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  transactions: d.transactions.map((item, i) =>
                                    i !== idx
                                      ? item
                                      : item.type === "INCOME"
                                      ? { ...item, toWalletType: nextWallet }
                                      : { ...item, fromWalletType: nextWallet }
                                  ),
                                }
                              : null
                          );
                        }}
                        className="min-h-[44px] rounded-xl border border-edge bg-card px-2.5 text-xs text-ink"
                      >
                        <option value="CASH">{WALLET_LABELS.CASH}</option>
                        <option value="EWALLET">{WALLET_LABELS.EWALLET}</option>
                        {txn.type === "TRANSFER" && (
                          <option value="SAVINGS">
                            {WALLET_LABELS.SAVINGS}
                          </option>
                        )}
                      </select>
                    </div>

                    <input
                      type="text"
                      aria-label="Catatan transaksi"
                      value={txn.note ?? ""}
                      placeholder={txn.category}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((d) =>
                          d
                            ? {
                                ...d,
                                transactions: d.transactions.map((item, i) =>
                                  i === idx ? { ...item, note: val } : item
                                ),
                              }
                            : null
                        );
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs text-ink"
                    />
                  </div>
                ))}

                {/* New Tasks */}
                {draft.tasks.map((task, idx) => (
                  <div
                    key={`task-${idx}`}
                    className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <CheckSquare className="h-4 w-4 text-primary shrink-0" />
                        <span className="text-xs font-bold text-ink truncate">
                          Tugas Baru
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  tasks: d.tasks.filter((_, i) => i !== idx),
                                }
                              : null
                          )
                        }
                        aria-label="Hapus draf tugas baru"
                        className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <input
                      type="text"
                      aria-label="Judul tugas baru"
                      value={task.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((d) =>
                          d
                            ? {
                                ...d,
                                tasks: d.tasks.map((item, i) =>
                                  i === idx ? { ...item, title: val } : item
                                ),
                              }
                            : null
                        );
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs font-medium text-ink"
                    />

                    {subjects.length > 0 && (
                      <select
                        aria-label="Mata pelajaran tugas"
                        value={task.subjectId ?? ""}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  tasks: d.tasks.map((item, i) =>
                                    i === idx ? { ...item, subjectId: val } : item
                                  ),
                                }
                              : null
                          );
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs text-ink"
                      >
                        <option value="">Tanpa mapel</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}

                {/* Complete Existing Tasks */}
                {draft.completeTasks.map((item, idx) => {
                  const info = taskLookup[item.taskId];
                  return (
                    <div
                      key={`complete-${item.taskId}-${idx}`}
                      className="rounded-2xl border border-success/35 bg-success/5 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-ink truncate">
                            Selesai: {info?.title ?? item.title ?? "Tugas"}
                          </p>
                          {info?.subject && (
                            <p className="text-[11px] text-ink-muted truncate">
                              {info.subject}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  completeTasks: d.completeTasks.filter(
                                    (_, i) => i !== idx
                                  ),
                                }
                              : null
                          )
                        }
                        aria-label="Hapus draf penyelesaian tugas"
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}

                {/* Habit Updates */}
                {draft.habitUpdates.map((item, idx) => {
                  const info = habitLookup[item.habitId];
                  return (
                    <div
                      key={`habit-${item.habitId}-${idx}`}
                      className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <Check className="h-4 w-4 text-success shrink-0" />
                        <span className="text-xs font-semibold text-ink truncate">
                          Habit: {info?.title ?? "Habit"}{" "}
                          {item.incrementBy
                            ? `(+${item.incrementBy}${
                                info?.unitLabel ? ` ${info.unitLabel}` : ""
                              })`
                            : "(Selesai)"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  habitUpdates: d.habitUpdates.filter(
                                    (_, i) => i !== idx
                                  ),
                                }
                              : null
                          )
                        }
                        aria-label="Hapus draf habit"
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={handleCommitAll}
                  disabled={isCommitting}
                  className="w-full min-h-[48px] rounded-full bg-success text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>
                    {isCommitting
                      ? "Menyimpan..."
                      : `Simpan Semua (${totalDraftItems})`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
    </CenterModal>
  );
}
