"use client";

import { useState } from "react";
import {
  Armchair,
  Award,
  BookOpen,
  Cat,
  Clock,
  CloudSun,
  Coffee,
  Coins,
  Flame,
  Footprints,
  LampDesk,
  Laptop,
  Layers,
  Leaf,
  Lightbulb,
  Sparkles,
  Sprout,
  Store,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { LumoRoomCanvas } from "@/components/lab/LumoRoomCanvas";
import { toast } from "@/components/ui/Toast";
import {
  computeCoinWallet,
  ROOM_CATALOG,
  ROOM_CATEGORIES,
  ROOM_THEMES,
  type RoomCatalogItem,
  type RoomItemCategory,
  type RpgProgressSummary,
} from "@/lib/lab-rpg";
import { getWibSkyPhase, mapWmoWeatherCode } from "@/lib/weather-sky";

const ITEM_ICON: Record<RoomCatalogItem["icon"], typeof LampDesk> = {
  LampDesk,
  Sprout,
  Layers,
  BookOpen,
  Sparkles,
  CloudSun,
  Laptop,
  Flame,
  Footprints,
  Coffee,
  Clock,
  Leaf,
  Armchair,
  Award,
  Cat,
};

export interface LumoRoomCardProps {
  rpgProgress: RpgProgressSummary;
}

export function LumoRoomCard({ rpgProgress }: LumoRoomCardProps) {
  const {
    state,
    weatherData,
    playSfx,
    rpgBuyItem,
    rpgToggleEquipItem,
    rpgSelectOrBuyTheme,
    rpgToggleLamp,
  } = useLab();

  const [subTab, setSubTab] = useState<"shop" | "themes">("shop");
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | RoomItemCategory
  >("ALL");
  const [pokeToken, setPokeToken] = useState(0);

  const wallet = computeCoinWallet({
    serverEarnedCoins: rpgProgress.serverEarnedCoins,
    ownedItemIds: state.rpg.ownedItems,
    ownedThemeIds: state.rpg.ownedThemes,
  });

  const skyPhase = getWibSkyPhase().phase;
  const weatherGroup =
    state.flags.weatherSky &&
    state.weatherLocation &&
    weatherData?.ok &&
    typeof weatherData.weatherCode === "number"
      ? mapWmoWeatherCode(weatherData.weatherCode).group
      : null;

  const hasLampEquipped = state.rpg.equippedItems.includes("desk_lamp");
  const visibleCatalog =
    categoryFilter === "ALL"
      ? ROOM_CATALOG
      : ROOM_CATALOG.filter((item) => item.category === categoryFilter);

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Store className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Kamar Lumo &amp; Toko Koin
            </h2>
            <p className="text-xs text-ink-muted truncate">
              {state.rpg.ownedItems.length}/{ROOM_CATALOG.length} dekorasi dimiliki
            </p>
          </div>
        </div>
      </div>

      {/* Transparent Coin Wallet Banner */}
      <div className="rounded-2xl border border-edge bg-surface-container-low px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Coins className="h-5 w-5 text-accent-amber shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-ink-muted truncate">
              Saldo Koin Lumo
            </p>
            <p className="text-lg font-bold text-ink tabular-nums leading-tight">
              {wallet.balance} Koin
            </p>
          </div>
        </div>
        <div className="text-right text-[10px] text-ink-muted tabular-nums shrink-0 leading-snug">
          <p>Habit +2 · Tugas +4 · Quest +12</p>
          <p>Total didapat: {wallet.totalEarned}</p>
        </div>
      </div>

      {/* Cozy Room Canvas */}
      <div className="space-y-2">
        <LumoRoomCanvas
          equippedItems={state.rpg.equippedItems}
          themeId={state.rpg.roomTheme}
          skyPhase={skyPhase}
          weatherGroup={weatherGroup}
          lampDimmed={state.rpg.lampDimmed}
          pokeToken={pokeToken}
          onPokeLumo={() => {
            setPokeToken((p) => p + 1);
            playSfx("lumoPoke");
          }}
        />

        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-ink-muted">
            Ketuk Lumo di kamar untuk menyapa.
          </p>
          {hasLampEquipped && (
            <button
              type="button"
              onClick={() => {
                rpgToggleLamp();
                playSfx("toggle");
              }}
              className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Lightbulb
                className={`h-4 w-4 shrink-0 ${
                  state.rpg.lampDimmed ? "text-ink-muted" : "text-accent-amber"
                }`}
              />
              <span>{state.rpg.lampDimmed ? "Nyalakan" : "Redupkan"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          aria-pressed={subTab === "shop"}
          onClick={() => {
            setSubTab("shop");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            subTab === "shop"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Dekorasi ({ROOM_CATALOG.length})
        </button>
        <button
          type="button"
          aria-pressed={subTab === "themes"}
          onClick={() => {
            setSubTab("themes");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            subTab === "themes"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Suasana ({ROOM_THEMES.length})
        </button>
      </div>

      {subTab === "shop" ? (
        <div className="space-y-3">
          {/* Category Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(["ALL", ...ROOM_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={categoryFilter === cat}
                onClick={() => {
                  setCategoryFilter(cat);
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-3 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  categoryFilter === cat
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {cat === "ALL" ? "Semua" : cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {visibleCatalog.map((item) => {
              const Icon = ITEM_ICON[item.icon];
              const owned = state.rpg.ownedItems.includes(item.id);
              const equipped = state.rpg.equippedItems.includes(item.id);
              const affordable = wallet.balance >= item.price;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-edge bg-surface-container-low/80 p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <Icon className="h-4.5 w-4.5 text-primary shrink-0" />
                      <span className="text-[10px] font-bold text-ink-muted tabular-nums">
                        {item.price} Koin
                      </span>
                    </div>
                    <p className="text-[10px] font-medium text-ink-muted">
                      {item.category}
                    </p>
                    <p className="text-xs font-bold text-ink leading-tight">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-ink-muted leading-snug">
                      {item.description}
                    </p>
                  </div>

                  {owned ? (
                    <button
                      type="button"
                      onClick={() => {
                        rpgToggleEquipItem(item.id);
                        playSfx("toggle");
                      }}
                      className={`w-full min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        equipped
                          ? "border-success/40 bg-success/15 text-success"
                          : "border-edge bg-card text-ink"
                      }`}
                    >
                      {equipped ? "Terpasang" : "Pasang"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        const res = rpgBuyItem(
                          item.id,
                          rpgProgress.serverEarnedCoins
                        );
                        if (res.ok) {
                          playSfx("questWin");
                          toast.success(`${item.name} berhasil dibeli & dipasang!`);
                        } else if (res.reason === "INSUFFICIENT") {
                          toast.info("Koin belum cukup. Selesaikan habit/tugas dulu!");
                        }
                      }}
                      className="w-full min-h-[44px] px-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold cursor-pointer disabled:opacity-45 tabular-nums"
                    >
                      Beli ({item.price})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {ROOM_THEMES.map((t) => {
            const owned = state.rpg.ownedThemes.includes(t.id) || t.price === 0;
            const active = state.rpg.roomTheme === t.id;
            const affordable = wallet.balance >= t.price;

            return (
              <div
                key={t.id}
                className="rounded-2xl border border-edge bg-surface-container-low/80 px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="h-7 w-7 rounded-lg border border-edge shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${t.wallTop} 50%, ${t.floorTop} 50%)`,
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-ink truncate">
                      {t.name}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {t.description}
                    </p>
                  </div>
                </div>

                {owned ? (
                  <button
                    type="button"
                    onClick={() => {
                      rpgSelectOrBuyTheme(t.id, rpgProgress.serverEarnedCoins);
                      playSfx("toggle");
                    }}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap ${
                      active
                        ? "border-success/40 bg-success/15 text-success"
                        : "border-edge bg-card text-ink"
                    }`}
                  >
                    {active ? "Dipakai" : "Pakai"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => {
                      const res = rpgSelectOrBuyTheme(
                        t.id,
                        rpgProgress.serverEarnedCoins
                      );
                      if (res.ok) {
                        playSfx("questWin");
                        toast.success(`Suasana kamar ${t.name} aktif!`);
                      } else {
                        toast.info("Koin belum cukup untuk tema ini.");
                      }
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0 whitespace-nowrap tabular-nums"
                  >
                    Beli {t.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
