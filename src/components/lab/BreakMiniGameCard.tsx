"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flame, Gamepad2, Play, Trophy } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  computeMiniGameAnswerScore,
  generateMiniGameQuestion,
  loadMiniGameScores,
  MINIGAME_DURATION_SEC,
  saveMiniGameScores,
  type MiniGameHighScores,
  type MiniGameMode,
  type MiniGameQuestion,
} from "@/lib/lab-minigame";

export interface BreakMiniGameCardProps {
  compact?: boolean;
  onClose?: () => void;
}

export function BreakMiniGameCard({
  compact = false,
  onClose,
}: BreakMiniGameCardProps) {
  const { state, setFlag, playSfx } = useLab();

  const [mode, setMode] = useState<MiniGameMode>("vocab_sprint");
  const [phase, setPhase] = useState<"idle" | "playing" | "result">("idle");
  const [scores, setScores] = useState<MiniGameHighScores>({
    bestVocabScore: 0,
    bestFormulaScore: 0,
    totalGamesPlayed: 0,
    lastPlayedAtIso: null,
  });

  const [timeLeft, setTimeLeft] = useState(MINIGAME_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [question, setQuestion] = useState<MiniGameQuestion | null>(null);
  const [feedback, setFeedback] = useState<{
    selected: string;
    isCorrect: boolean;
  } | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const scoreRef = useRef(0);

  useEffect(() => {
    setScores(loadMiniGameScores());
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const finishGame = useCallback(() => {
    setPhase("result");
    const finalScore = scoreRef.current;
    setScores((prev) => {
      const prevBest =
        mode === "vocab_sprint" ? prev.bestVocabScore : prev.bestFormulaScore;
      const broke = finalScore > prevBest && finalScore > 0;
      setIsNewRecord(broke);
      if (broke) playSfx("questWin");
      else playSfx("complete");

      const next: MiniGameHighScores = {
        bestVocabScore:
          mode === "vocab_sprint"
            ? Math.max(prev.bestVocabScore, finalScore)
            : prev.bestVocabScore,
        bestFormulaScore:
          mode === "formula_blitz"
            ? Math.max(prev.bestFormulaScore, finalScore)
            : prev.bestFormulaScore,
        totalGamesPlayed: prev.totalGamesPlayed + 1,
        lastPlayedAtIso: new Date().toISOString(),
      };
      saveMiniGameScores(next);
      return next;
    });
  }, [mode, playSfx]);

  useEffect(() => {
    if (phase !== "playing") return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          window.setTimeout(finishGame, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, finishGame]);

  if (!compact && !state.flags.breakMiniGame) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Mini-Game Jeda Fokus
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("breakMiniGame", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  function startGame() {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    scoreRef.current = 0;
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setIsNewRecord(false);
    setFeedback(null);
    setTimeLeft(MINIGAME_DURATION_SEC);
    setQuestion(generateMiniGameQuestion(mode));
    setPhase("playing");
    playSfx("toggle");
  }

  function handlePickOption(opt: string) {
    if (!question || feedback || phase !== "playing") return;
    const isCorrect = opt === question.correctAnswer;
    const res = computeMiniGameAnswerScore(isCorrect, streak);

    scoreRef.current += res.pointsAdded;
    setScore(scoreRef.current);
    setStreak(res.nextStreak);
    setMaxStreak((m) => Math.max(m, res.nextStreak));
    setAnsweredCount((c) => c + 1);
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      playSfx("habitStep", { step: Math.min(5, res.nextStreak), total: 5 });
    } else {
      playSfx("toggle");
    }

    setFeedback({ selected: opt, isCorrect });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      setQuestion((prev) => generateMiniGameQuestion(mode, prev?.id));
      feedbackTimerRef.current = null;
    }, 320);
  }

  const bestForMode =
    mode === "vocab_sprint" ? scores.bestVocabScore : scores.bestFormulaScore;
  const accuracy =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return (
    <section
      className={
        compact
          ? "space-y-4"
          : "rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4"
      }
    >
      {!compact && (
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Gamepad2 className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-ink truncate">
                Mini-Game Jeda Fokus
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Penyegar otak 60 detik • English, B. Jawa &amp; Rumus
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
            Gel. 3C
          </span>
        </div>
      )}

      {phase === "idle" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={mode === "vocab_sprint"}
              onClick={() => {
                setMode("vocab_sprint");
                playSfx("tap");
              }}
              className={`min-h-[54px] p-2.5 rounded-2xl border text-left cursor-pointer ${
                mode === "vocab_sprint"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink"
              }`}
            >
              <span className="block text-xs font-bold">Kilat Kosakata</span>
              <span
                className={`block text-[10px] tabular-nums mt-0.5 ${
                  mode === "vocab_sprint"
                    ? "text-primary-foreground/90"
                    : "text-ink-muted"
                }`}
              >
                Rekor: {scores.bestVocabScore}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={mode === "formula_blitz"}
              onClick={() => {
                setMode("formula_blitz");
                playSfx("tap");
              }}
              className={`min-h-[54px] p-2.5 rounded-2xl border text-left cursor-pointer ${
                mode === "formula_blitz"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink"
              }`}
            >
              <span className="block text-xs font-bold">Kuis Kilat Rumus</span>
              <span
                className={`block text-[10px] tabular-nums mt-0.5 ${
                  mode === "formula_blitz"
                    ? "text-primary-foreground/90"
                    : "text-ink-muted"
                }`}
              >
                Rekor: {scores.bestFormulaScore}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={startGame}
            className="w-full min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="h-4 w-4 shrink-0" />
            <span>Mulai 60 Detik</span>
          </button>
        </div>
      )}

      {phase === "playing" && question && (
        <div className="space-y-3">
          {/* Timer + Score Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-ink">{timeLeft} dtk</span>
              <span className="flex items-center gap-2">
                {streak >= 3 && (
                  <span className="px-2 py-0.5 rounded-full bg-accent-amber/20 text-accent-amber text-[10px] flex items-center gap-1">
                    <Flame className="h-3 w-3 shrink-0" />
                    <span>×{streak}</span>
                  </span>
                )}
                <span className="text-primary">{score} poin</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${(timeLeft / MINIGAME_DURATION_SEC) * 100}%` }}
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="rounded-2xl border border-edge bg-surface-container-low p-4 text-center space-y-1.5">
            <span className="inline-block px-2 py-0.5 rounded-full bg-card border border-edge/60 text-[10px] font-bold text-ink-muted">
              {question.badge}
            </span>
            <p className="text-base sm:text-lg font-bold text-ink leading-snug">
              {question.prompt}
            </p>
          </div>

          {/* 4 Big Thumb-Friendly Options */}
          <div className="grid grid-cols-2 gap-2">
            {question.options.map((opt) => {
              const isPicked = feedback?.selected === opt;
              const isAnswer = opt === question.correctAnswer;
              let btnClass =
                "border-edge bg-card hover:bg-surface-container text-ink";
              if (feedback) {
                if (isAnswer) {
                  btnClass = "border-success bg-success/15 text-success";
                } else if (isPicked && !feedback.isCorrect) {
                  btnClass = "border-danger bg-danger/15 text-danger";
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handlePickOption(opt)}
                  className={`min-h-[52px] px-3 py-2 rounded-xl border text-xs font-bold leading-snug cursor-pointer transition-colors ${btnClass}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === "result" && (
        <div className="rounded-2xl border border-edge bg-surface-container-low p-4 text-center space-y-3">
          <Trophy className="h-8 w-8 text-accent-amber mx-auto" />
          <div className="space-y-0.5">
            {isNewRecord && (
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                Rekor Baru!
              </p>
            )}
            <p className="text-2xl font-extrabold text-ink tabular-nums">
              {score} Poin
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              Akurasi {accuracy}% · Kombo maks ×{maxStreak} · Rekor:{" "}
              {bestForMode}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={startGame}
              className="flex-1 min-h-[44px] rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              Main Lagi
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-full border border-edge bg-card text-xs font-semibold text-ink cursor-pointer"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
