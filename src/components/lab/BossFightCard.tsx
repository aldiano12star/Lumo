"use client";

import { useEffect, useRef, useState } from "react";
import { Shield, Swords, Trophy, X } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { BossSpriteCanvas } from "@/components/lab/BossSpriteCanvas";
import { toast } from "@/components/ui/Toast";
import { getWibDateKey } from "@/lib/date-wib";
import {
  BOSS_ARCHETYPES,
  BOSS_ATTACKS,
  BOSS_DIFFICULTIES,
  BOSS_PRESETS,
  computeBossSnapshot,
  type BossArchetype,
  type BossAttackId,
  type BossDifficultyId,
  type RpgProgressSummary,
} from "@/lib/lab-rpg";

export interface BossFightCardProps {
  rpgProgress: RpgProgressSummary;
}

export function BossFightCard({ rpgProgress }: BossFightCardProps) {
  const {
    state,
    setFlag,
    playSfx,
    rpgCreateBoss,
    rpgAttackBoss,
    rpgClaimBossVictory,
    rpgCancelBoss,
  } = useLab();

  const [bossName, setBossName] = useState("");
  const [difficulty, setDifficulty] = useState<BossDifficultyId>("chapter");
  const [archetype, setArchetype] = useState<BossArchetype>("formula_golem");
  const [confirmCancel, setConfirmCancel] = useState(false);

  const [hitToken, setHitToken] = useState(0);
  const [floatingDmg, setFloatingDmg] = useState<{
    key: number;
    text: string;
    isCrit: boolean;
  } | null>(null);
  const dmgTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dmgTimerRef.current !== null) {
        window.clearTimeout(dmgTimerRef.current);
      }
    };
  }, []);

  if (!state.flags.bossFight) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Boss Fight Ulangan
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("bossFight", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const currentProgress = {
    tasksDone: rpgProgress.totalTasksDone,
    habitTicks: rpgProgress.totalHabitTicks,
    questsDone: rpgProgress.totalQuestsDone,
  };

  const activeBoss = state.rpg.activeBoss;
  const snapshot = activeBoss
    ? computeBossSnapshot(activeBoss, currentProgress)
    : null;

  function handleSpawnBoss(e: React.FormEvent) {
    e.preventDefault();
    const clean = bossName.trim();
    if (clean.length < 2) {
      toast.info("Ketik nama ujian atau target belajar dulu.");
      return;
    }

    rpgCreateBoss({
      name: clean,
      difficulty,
      archetype,
      createdDateKey: getWibDateKey(),
      baseline: currentProgress,
    });
    setBossName("");
    setConfirmCancel(false);
    playSfx("complete");
    toast.success(`Boss "${clean}" muncul! Ayo taklukkan pelan-pelan.`);
  }

  function handleAttack(attackId: BossAttackId) {
    const res = rpgAttackBoss(attackId);
    if (!res) return;

    setHitToken((t) => t + 1);
    playSfx(res.isCritical ? "questWin" : "habitStep", { step: res.isCritical ? 5 : 3, total: 5 });

    if (dmgTimerRef.current !== null) {
      window.clearTimeout(dmgTimerRef.current);
    }
    setFloatingDmg({
      key: Date.now(),
      text: res.isCritical
        ? `-${res.damageDealt}! KRITIKAL!`
        : `-${res.damageDealt}`,
      isCrit: res.isCritical,
    });
    dmgTimerRef.current = window.setTimeout(() => {
      setFloatingDmg(null);
      dmgTimerRef.current = null;
    }, 950);
  }

  function handleClaim() {
    const res = rpgClaimBossVictory(currentProgress, getWibDateKey());
    if (res.ok) {
      playSfx("levelUp");
      toast.success(`Menang! +${res.rewardGranted} Koin Lumo masuk ke dompet.`);
    }
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Swords className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Boss Fight Ulangan
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Tugas, habit &amp; quest baru otomatis melukai Boss
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 2D
        </span>
      </div>

      {!activeBoss || !snapshot ? (
        <form onSubmit={handleSpawnBoss} className="space-y-3">
          {/* Quick 1-Tap Presets */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-secondary">
              Preset Cepat
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BOSS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setBossName(preset.name);
                    setDifficulty(preset.difficulty);
                    setArchetype(preset.archetype);
                    playSfx("tap");
                  }}
                  className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Nama Ujian / Target
            </span>
            <input
              type="text"
              maxLength={60}
              value={bossName}
              onChange={(e) => setBossName(e.target.value)}
              placeholder="Mis. PTS Fisika Bab 4..."
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-edge bg-surface-container-low text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </label>

          {/* Difficulty Picker */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-secondary">
              Tingkat Kesulitan
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {BOSS_DIFFICULTIES.map((diff) => (
                <button
                  key={diff.id}
                  type="button"
                  aria-pressed={difficulty === diff.id}
                  onClick={() => {
                    setDifficulty(diff.id);
                    playSfx("toggle");
                  }}
                  className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center cursor-pointer transition-colors ${
                    difficulty === diff.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                  }`}
                >
                  <span className="block text-[11px] font-bold leading-tight">
                    {diff.label}
                  </span>
                  <span
                    className={`block text-[9px] leading-tight mt-0.5 tabular-nums ${
                      difficulty === diff.id
                        ? "text-primary-foreground/90"
                        : "text-ink-muted"
                    }`}
                  >
                    {diff.maxHp} HP · +{diff.rewardCoins}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Archetype Picker */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-secondary">
              Wujud Boss
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {BOSS_ARCHETYPES.map((arch) => (
                <button
                  key={arch.id}
                  type="button"
                  aria-pressed={archetype === arch.id}
                  onClick={() => {
                    setArchetype(arch.id);
                    playSfx("tap");
                  }}
                  className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                    archetype === arch.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: arch.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{arch.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-semibold cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Swords className="h-4 w-4 shrink-0" />
            <span>Mulai Tantangan Boss</span>
          </button>
        </form>
      ) : (
        <div className="space-y-3.5">
          {/* Active Boss Arena */}
          <div className="relative rounded-2xl border border-edge bg-surface-container-low/80 px-4 pt-4 pb-3 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  {BOSS_DIFFICULTIES.find((d) => d.id === activeBoss.difficulty)
                    ?.label ?? "Tantangan"}{" "}
                  · Hadiah +{activeBoss.rewardCoins} Koin
                </p>
                <h3 className="text-base font-bold text-ink truncate">
                  {activeBoss.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Batalkan atau ganti Boss"
                onClick={() => setConfirmCancel((v) => !v)}
                className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 rounded-full flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {confirmCancel && (
              <div className="rounded-xl border border-danger/30 bg-danger/10 p-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-ink">
                  Ganti Boss ini? Progres HP akan direset.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    rpgCancelBoss();
                    setConfirmCancel(false);
                    playSfx("tap");
                  }}
                  className="min-h-[44px] px-3 rounded-lg bg-danger text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
                >
                  Ya, Ganti
                </button>
              </div>
            )}

            <div className="relative flex items-center justify-center">
              <BossSpriteCanvas
                archetype={activeBoss.archetype}
                isDefeated={snapshot.isDefeated}
                hitToken={hitToken}
                size={168}
              />
              {floatingDmg && (
                <span
                  key={floatingDmg.key}
                  className={`pointer-events-none absolute top-2 right-6 px-2.5 py-1 rounded-full text-xs font-extrabold shadow-sm animate-bounce motion-reduce:animate-none ${
                    floatingDmg.isCrit
                      ? "bg-accent-amber text-[#1C201B]"
                      : "bg-primary text-primary-foreground"
                  }`}
                >
                  {floatingDmg.text}
                </span>
              )}
            </div>

            {/* Smooth HP Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-ink-secondary flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>HP Boss</span>
                </span>
                <span className="font-bold text-ink">
                  {snapshot.currentHp} / {snapshot.maxHp} HP
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    snapshot.isDefeated
                      ? "bg-success"
                      : snapshot.hpPct <= 30
                      ? "bg-accent-amber"
                      : "bg-primary"
                  }`}
                  style={{ width: `${snapshot.hpPct}%` }}
                />
              </div>
              <p className="text-[11px] text-ink-muted tabular-nums">
                Otomatis: -{snapshot.autoDamage} HP · Belajar: -
                {snapshot.manualDamage} HP (Serangan #{activeBoss.attackCount})
              </p>
            </div>
          </div>

          {snapshot.isDefeated ? (
            <div className="rounded-2xl border border-success/35 bg-success/10 p-4 text-center space-y-2.5">
              <Trophy className="h-8 w-8 text-accent-amber mx-auto" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-ink">
                  Boss {activeBoss.name} Takluk!
                </p>
                <p className="text-xs text-ink-secondary">
                  Kerja keras belajarmu berhasil mengalahkannya.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClaim}
                className="w-full min-h-[46px] px-4 rounded-full bg-success text-primary-foreground text-sm font-semibold cursor-pointer tabular-nums"
              >
                Klaim +{activeBoss.rewardCoins} Koin Lumo
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] text-ink-muted">
                Tiap serangan ke-3 memicu kombo{" "}
                <strong className="text-primary">+10 DMG Kritikal!</strong>
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {BOSS_ATTACKS.map((atk) => (
                  <button
                    key={atk.id}
                    type="button"
                    onClick={() => handleAttack(atk.id)}
                    className="min-h-[52px] px-2 py-1.5 rounded-xl border border-edge bg-card hover:bg-surface-container text-center cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <span className="block text-[11px] font-bold text-ink leading-tight">
                      {atk.shortLabel}
                    </span>
                    <span className="block text-[10px] font-semibold text-primary tabular-nums mt-0.5">
                      -{atk.damage} DMG
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hall of Fame */}
      {state.rpg.defeatedBosses.length > 0 && (
        <div className="pt-3 border-t border-edge/60 space-y-2">
          <div className="flex items-center gap-1.5">
            <Trophy className="h-4 w-4 text-accent-amber shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Aula Kemenangan ({state.rpg.defeatedBosses.length})
            </h3>
          </div>
          <ul className="space-y-1.5">
            {state.rpg.defeatedBosses.slice(0, 5).map((db) => (
              <li
                key={db.id}
                className="rounded-xl bg-surface-container-low border border-edge/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-ink truncate">
                  {db.name}
                </span>
                <span className="text-[11px] font-semibold text-success whitespace-nowrap shrink-0 tabular-nums">
                  +{db.rewardCoins} Koin · {db.defeatedDateKey.slice(5)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
