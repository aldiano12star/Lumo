"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  Receipt,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { toast } from "@/components/ui/Toast";
import { formatRupiah } from "@/lib/date-wib";
import {
  DEMO_RECEIPT_TEXTS,
  parseIndonesianReceiptText,
  toFinanceWalletType,
  type ReceiptParseResult,
  type ReceiptWalletKind,
} from "@/lib/lab-receipt-ocr";
import { TRANSACTION_CATEGORIES } from "@/lib/validations/finance.schema";
import { createTransactionAction } from "@/server/actions/finance.actions";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CANVAS_WIDTH = 1400;

async function preprocessReceiptImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale =
      bitmap.width > MAX_CANVAS_WIDTH ? MAX_CANVAS_WIDTH / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas tidak tersedia di browser ini.");
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Grayscale + penajaman kontras lembut agar teks struk termal lebih tajam
    const contrast = 1.42;
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const boosted = Math.max(
        0,
        Math.min(255, Math.round((gray - 128) * contrast + 128))
      );
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

function translateOcrStatus(rawStatus: string): string {
  const s = rawStatus.toLowerCase();
  if (s.includes("loading tesseract")) return "Menyiapkan mesin OCR...";
  if (s.includes("loading language")) return "Mengunduh kamus Bahasa Indonesia...";
  if (s.includes("initializing api") || s.includes("initializing tesseract")) {
    return "Menginisialisasi pemindai...";
  }
  if (s.includes("recognizing")) return "Membaca angka & nama toko...";
  return "Memproses gambar struk...";
}

const EXPENSE_CATEGORIES = TRANSACTION_CATEGORIES.filter(
  (c) => c !== "Uang Saku" && c !== "Tabungan"
);

export interface ReceiptOcrCardProps {
  embedded?: boolean;
  onCloseDrawer?: () => void;
}

export default function ReceiptOcrCard({
  embedded = false,
  onCloseDrawer,
}: ReceiptOcrCardProps = {}) {
  const { playSfx } = useLab();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const workerRef = useRef<{ terminate: () => Promise<unknown> } | null>(null);
  const mountedRef = useRef(true);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");
  const [rawText, setRawText] = useState("");
  const [parsed, setParsed] = useState<ReceiptParseResult | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [showDemos, setShowDemos] = useState(false);

  // Editable form state
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [categoryInput, setCategoryInput] = useState<string>("Makanan/Jajan");
  const [walletInput, setWalletInput] = useState<ReceiptWalletKind>("tunai");
  const [saving, setSaving] = useState(false);
  const [savedAmount, setSavedAmount] = useState<number | null>(null);

  const revokeCurrentPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      revokeCurrentPreview();
      if (workerRef.current) {
        const active = workerRef.current;
        workerRef.current = null;
        void active.terminate().catch(() => undefined);
      }
    };
  }, []);

  function applyParsedResult(text: string) {
    const result = parseIndonesianReceiptText(text);
    setRawText(text);
    setParsed(result);
    setAmountInput(result.totalAmount ? String(result.totalAmount) : "");
    setNoteInput(result.suggestedNote);
    setWalletInput(result.walletType);
    setCategoryInput("Makanan/Jajan");
    setSavedAmount(null);
    setShowRaw(false);
  }

  function handleSelectDemo(sampleText: string) {
    revokeCurrentPreview();
    setPreviewUrl(null);
    setShowDemos(false);
    applyParsedResult(sampleText);
    playSfx("habitStep", { step: 3, total: 5 });
    toast.success("Struk contoh berhasil dipindai!");
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.info("Pilih file gambar (JPG/PNG/WebP).");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.info("Ukuran gambar maksimal 10 MB agar RAM perangkat tetap aman.");
      return;
    }

    revokeCurrentPreview();
    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
    setSavedAmount(null);
    setParsed(null);
    setRawText("");
    setShowDemos(false);

    setScanning(true);
    setProgress(5);
    setStatusLabel("Menajamkan foto struk...");

    let worker: {
      recognize: (
        image: HTMLCanvasElement
      ) => Promise<{ data: { text: string } }>;
      terminate: () => Promise<unknown>;
    } | null = null;

    try {
      const processedCanvas = await preprocessReceiptImage(file);
      setProgress(15);
      setStatusLabel("Menyiapkan mesin OCR...");

      // Lazy dynamic import: tesseract.js TIDAK pernah masuk bundle utama atau chunk awal /lab
      const { createWorker } = await import("tesseract.js");

      const workerLogger = (msg: { status?: string; progress?: number }) => {
        if (typeof msg.status === "string") {
          setStatusLabel(translateOcrStatus(msg.status));
        }
        if (typeof msg.progress === "number" && Number.isFinite(msg.progress)) {
          const pct = Math.min(98, Math.max(15, Math.round(msg.progress * 100)));
          setProgress(pct);
        }
      };

      try {
        worker = await createWorker("ind+eng", 1, { logger: workerLogger });
      } catch {
        setStatusLabel("Kamus Indonesia lambat, mencoba bahasa Inggris...");
        worker = await createWorker("eng", 1, { logger: workerLogger });
      }
      workerRef.current = worker;

      const {
        data: { text },
      } = await worker.recognize(processedCanvas);

      if (!mountedRef.current) return;
      setProgress(100);
      applyParsedResult(text);
      playSfx("complete");
      toast.success("Foto struk selesai dibaca!");
    } catch {
      if (mountedRef.current) {
        toast.error(
          "Gagal memproses OCR di browser. Pastikan gambar jelas atau coba Struk Contoh."
        );
      }
    } finally {
      workerRef.current = null;
      if (worker) {
        await worker.terminate().catch(() => undefined);
      }
      if (mountedRef.current) {
        setScanning(false);
        setStatusLabel("");
      }
    }
  }

  async function handleSaveTransaction(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Math.round(Number(amountInput.replace(/[^\d]/g, "")));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.info("Masukkan nominal pengeluaran yang valid (> Rp 0).");
      return;
    }

    setSaving(true);
    try {
      const res = await createTransactionAction({
        type: "EXPENSE",
        amount: numericAmount,
        category: categoryInput,
        note: noteInput.trim() || "Belanja (scan struk)",
        fromWalletType: toFinanceWalletType(walletInput),
        occurredAt: new Date(),
      });

      if (!res.success) {
        toast.error(res.message || "Gagal menyimpan transaksi ke Keuangan.");
        return;
      }

      setSavedAmount(numericAmount);
      playSfx("questWin");
      toast.success("Pengeluaran berhasil disimpan ke Keuangan!");
    } catch {
      toast.error("Gagal menghubungi server. Coba lagi sebentar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={
        embedded
          ? "space-y-4"
          : "rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4"
      }
    >
      {!embedded && (
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Receipt className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-ink truncate">
                OCR Struk Belanja
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Scan lokal di HP/laptop • Tesseract.js lazy
              </p>
            </div>
          </div>
        </div>
      )}

      {embedded && (
        <div className="flex items-center gap-2 text-xs text-ink-muted px-0.5">
          <Receipt className="h-4 w-4 text-primary shrink-0" />
          <p className="leading-snug">
            Dipindai lokal di perangkatmu — langsung masuk ke Keuangan.
          </p>
        </div>
      )}

      {/* Input Action Buttons */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
        aria-label="Upload atau foto struk belanja"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          disabled={scanning}
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
        >
          {scanning ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Camera className="h-4 w-4 shrink-0" />
          )}
          <span>{scanning ? "Memindai..." : "Foto / Pilih Struk"}</span>
        </button>

        <button
          type="button"
          disabled={scanning}
          onClick={() => setShowDemos((prev) => !prev)}
          className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
        >
          <Sparkles className="h-4 w-4 text-accent-amber shrink-0" />
          <span>Coba Struk Contoh</span>
        </button>
      </div>

      {/* Demo Receipt Picker */}
      {showDemos && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-2xl border border-edge bg-surface-container-low p-3">
          {DEMO_RECEIPT_TEXTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSelectDemo(sample.rawText)}
              className="min-h-[44px] px-3 rounded-xl border border-edge bg-card hover:bg-surface-container text-xs font-semibold text-ink text-left cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      )}

      {/* Progress Bar OCR */}
      {scanning && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-edge bg-surface-container-low p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink truncate">
              {statusLabel}
            </span>
            <span className="font-bold text-primary tabular-nums shrink-0">
              {progress}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-edge overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Confirmation Form */}
      {parsed && !scanning && (
        <form
          onSubmit={(e) => void handleSaveTransaction(e)}
          className="rounded-2xl border border-edge bg-surface-container-low/75 p-3.5 space-y-3"
        >
          <div className="flex items-center gap-3">
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Pratinjau foto struk"
                className="h-14 w-14 rounded-xl border border-edge object-cover shrink-0 bg-card"
              />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-xs font-bold text-ink truncate">
                  {parsed.merchant}
                </p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    parsed.confidence === "high"
                      ? "bg-success/15 text-success"
                      : parsed.confidence === "medium"
                      ? "bg-warning/15 text-warning"
                      : "bg-danger/10 text-danger"
                  }`}
                >
                  {parsed.confidence === "high"
                    ? "Akurat"
                    : parsed.confidence === "medium"
                    ? "Perlu cek"
                    : "Isi manual"}
                </span>
              </div>
              <p className="text-[11px] text-ink-muted truncate">
                {parsed.matchedTotalLine
                  ? `Terbaca: ${parsed.matchedTotalLine}`
                  : "Nominal belum terdeteksi — isi di bawah."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink">Nominal (Rp)</span>
              <input
                type="number"
                min={1}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Contoh: 24500"
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink">Dompet</span>
              <div className="relative">
                <select
                  value={walletInput}
                  onChange={(e) =>
                    setWalletInput(
                      e.target.value === "ewallet" ? "ewallet" : "tunai"
                    )
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink"
                >
                  <option value="tunai">Tunai (CASH)</option>
                  <option value="ewallet">E-Wallet / QRIS</option>
                </select>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink">
                Keterangan / Catatan
              </span>
              <input
                type="text"
                maxLength={140}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Keterangan belanja..."
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink">Kategori</span>
              <select
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Accordion Teks Mentah OCR */}
          <div className="border-t border-edge/60 pt-2">
            <button
              type="button"
              aria-expanded={showRaw}
              onClick={() => setShowRaw((prev) => !prev)}
              className="w-full min-h-[44px] px-2 flex items-center justify-between text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>Lihat Teks Mentah OCR</span>
              </span>
              {showRaw ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>
            {showRaw && (
              <pre className="mt-1 rounded-xl border border-edge bg-card p-3 text-[11px] text-ink-secondary whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
                {rawText || "(Kosong)"}
              </pre>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Wallet className="h-4 w-4 shrink-0" />
            )}
            <span>
              {saving ? "Menyimpan..." : "Simpan ke Keuangan"}
            </span>
          </button>

          {savedAmount !== null && (
            <div className="rounded-xl border border-success/30 bg-success/10 px-3 py-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-success min-w-0 flex-1">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    Tersimpan {formatRupiah(savedAmount)}
                  </span>
                </span>
                <Link
                  href="/keuangan"
                  onClick={() => onCloseDrawer?.()}
                  className="font-bold text-primary hover:underline whitespace-nowrap shrink-0"
                >
                  Lihat Keuangan →
                </Link>
              </div>
              {onCloseDrawer && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      revokeCurrentPreview();
                      setPreviewUrl(null);
                      setParsed(null);
                      setRawText("");
                      setSavedAmount(null);
                    }}
                    className="min-h-[44px] px-3 rounded-xl border border-edge bg-card text-xs font-semibold text-ink cursor-pointer"
                  >
                    Pindai Lain
                  </button>
                  <button
                    type="button"
                    onClick={onCloseDrawer}
                    className="min-h-[44px] px-3 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
}
