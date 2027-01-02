"use client";

import { useEffect, useState } from "react";
import { Sparkles, Store } from "lucide-react";
import { LumoRoomCard } from "@/components/lab/LumoRoomCard";
import { HoloAchievementGallery } from "@/components/lab/HoloAchievementGallery";
import { useLab } from "@/components/lab/LabProvider";
import type { RpgProgressSummary } from "@/lib/lab-rpg";
import type { AchievementStatsInput } from "@/lib/lab-visuals";

export type KamarTabId = "kamar" | "kartu";

interface KamarHubClientProps {
  initialTab: KamarTabId;
  rpgProgress: RpgProgressSummary;
  achievementStats: AchievementStatsInput;
}

export function KamarHubClient({
  initialTab,
  rpgProgress,
  achievementStats,
}: KamarHubClientProps) {
  const { playSfx } = useLab();
  const [activeTab, setActiveTab] = useState<KamarTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-edge bg-surface-container-low p-1">
        <button
          type="button"
          data-sfx="custom"
          aria-pressed={activeTab === "kamar"}
          onClick={() => {
            setActiveTab("kamar");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === "kamar"
              ? "bg-card text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Store className="h-4 w-4 text-primary shrink-0" />
          <span>Kamar &amp; Toko</span>
        </button>

        <button
          type="button"
          data-sfx="custom"
          aria-pressed={activeTab === "kartu"}
          onClick={() => {
            setActiveTab("kartu");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === "kartu"
              ? "bg-card text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <span>Kartu Pencapaian</span>
        </button>
      </div>

      {activeTab === "kamar" ? (
        <LumoRoomCard rpgProgress={rpgProgress} />
      ) : (
        <HoloAchievementGallery stats={achievementStats} />
      )}
    </div>
  );
}
