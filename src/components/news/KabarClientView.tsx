"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Newspaper,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import {
  markBriefingReadAction,
  triggerManualBriefingAction,
} from "@/server/actions/system.actions";
import { toast } from "@/components/ui/Toast";

export interface KabarNewsItem {
  title: string;
  category: string;
  readTimeMinutes: number;
  summary: string;
  lumoTake: string;
  sourceUrl?: string | null;
}

export interface BriefingEdition {
  id: string;
  dateKey: string;
  dateLabel: string;
  lumoSummary: string;
  taskHighlight: string;
  items: KabarNewsItem[];
  isRead: boolean;
}

interface KabarClientViewProps {
  editions: BriefingEdition[];
  topicNames: string[];
}

export function KabarClientView({
  editions,
  topicNames,
}: KabarClientViewProps) {
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    editions[0]?.dateKey ?? ""
  );
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [isRefreshing, startRefreshTransition] = useTransition();
  const [isMarking, startMarkTransition] = useTransition();

  const activeEdition = useMemo(() => {
    if (editions.length === 0) return null;
    return (
      editions.find((e) => e.dateKey === selectedDateKey) ?? editions[0]
    );
  }, [editions, selectedDateKey]);

  const availableCategories = useMemo(() => {
    if (!activeEdition) return topicNames;
    const set = new Set<string>([
      ...topicNames,
      ...activeEdition.items.map((item) => item.category),
    ]);
    return Array.from(set);
  }, [activeEdition, topicNames]);

  const filteredItems = useMemo(() => {
    if (!activeEdition) return [];
    if (selectedTopic === "ALL") return activeEdition.items;
    return activeEdition.items.filter(
      (item) => item.category.toLowerCase() === selectedTopic.toLowerCase()
    );
  }, [activeEdition, selectedTopic]);

  function handleRefreshBriefing() {
    startRefreshTransition(async () => {
      const res = await triggerManualBriefingAction();
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleMarkRead(id: string) {
    startMarkTransition(async () => {
      const res = await markBriefingReadAction(id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  return (
    <div className="space-y-4">
      {/* Header Companion Card */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-3.5">
          <LumoAvatar
            expression={isRefreshing ? "THINKING" : "BRIEFING"}
            size={68}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-sm font-bold text-ink">
              {activeEdition
                ? `Edisi ${activeEdition.dateLabel}`
                : "Briefing Pagi Belum Terbit"}
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {activeEdition
                ? activeEdition.lumoSummary
                : "Tekan tombol di bawah untuk meminta Lumo merangkum berita terkini sesuai topik pilihanmu."}
            </p>
          </div>
        </div>

        {activeEdition && (
          <div className="rounded-2xl bg-surface-container-low border border-edge/70 px-3.5 py-2.5 text-xs text-ink">
            <span className="font-semibold text-primary">Sorotan Agenda: </span>
            <span className="text-ink-secondary">
              {activeEdition.taskHighlight}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshBriefing}
            disabled={isRefreshing}
            className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
            />
            <span>
              {isRefreshing ? "Menyusun Kabar..." : "Perbarui Kabar Sekarang"}
            </span>
          </button>

          {activeEdition && !activeEdition.isRead && (
            <button
              type="button"
              onClick={() => handleMarkRead(activeEdition.id)}
              disabled={isMarking}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
              <span>Tandai Sudah Dibaca</span>
            </button>
          )}
        </div>
      </section>

      {/* Date Archive Picker (up to 14 days) */}
      {editions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {editions.map((ed) => (
            <button
              key={ed.id}
              type="button"
              onClick={() => setSelectedDateKey(ed.dateKey)}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeEdition?.dateKey === ed.dateKey
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {ed.dateLabel}
            </button>
          ))}
        </div>
      )}

      {/* Topic Filter Chips */}
      {activeEdition && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedTopic("ALL")}
            className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              selectedTopic === "ALL"
                ? "border-primary bg-primary/15 text-primary font-semibold"
                : "border-edge bg-card text-ink-secondary hover:text-ink"
            }`}
          >
            Semua Topik
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedTopic(cat)}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTopic === cat
                  ? "border-primary bg-primary/15 text-primary font-semibold"
                  : "border-edge bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* News Cards */}
      {!activeEdition ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-8 text-center space-y-2">
          <Newspaper className="h-6 w-6 text-ink-muted mx-auto" />
          <p className="text-sm text-ink-secondary">
            Belum ada arsip kabar harian. Tekan &quot;Perbarui Kabar Sekarang&quot; untuk edisi pertama.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-6 text-center">
          <p className="text-xs text-ink-secondary">
            Tidak ada artikel pada kategori ini untuk edisi tersebut.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredItems.map((item, idx) => (
            <li
              key={`${item.title}-${idx}`}
              className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-muted">
                <span className="font-semibold text-primary truncate">
                  {item.category}
                </span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{item.readTimeMinutes} mnt baca</span>
                </span>
              </div>

              <h3 className="text-base font-bold text-ink leading-snug">
                {item.title}
              </h3>

              <p className="text-sm text-ink-secondary leading-relaxed">
                {item.summary}
              </p>

              <div className="rounded-2xl bg-surface-container-low border border-edge/70 p-3 flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-accent-amber shrink-0 mt-0.5" />
                <p className="text-xs text-ink leading-relaxed min-w-0 flex-1">
                  <span className="font-semibold text-primary">
                    ✦ Lumo&apos;s Take:{" "}
                  </span>
                  {item.lumoTake}
                </p>
              </div>

              {item.sourceUrl && (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Baca Sumber</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
