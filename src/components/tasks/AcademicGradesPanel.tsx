"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import {
  ChevronRight,
  GraduationCap,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import {
  computeGradesSummary,
  computeSubjectSemesterBreakdown,
} from "@/lib/companion-helpers";
import {
  createGradeAction,
  deleteGradeAction,
  deleteSubjectAction,
  updateGradeAction,
  upsertSubjectAction,
} from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";
import type { GradeTrendPoint } from "@/components/tasks/GradesTrendChart";

const GradesTrendChart = dynamic(
  () => import("@/components/tasks/GradesTrendChart"),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-52 rounded-3xl border border-edge bg-card motion-safe:animate-pulse"
        aria-hidden="true"
      />
    ),
  }
);

export type GradeCategoryValue = "LATIHAN" | "UH" | "UTS" | "UAS";

export interface SubjectGradeItem {
  id: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
}

export interface GradeRecordItem {
  id: string;
  subjectId: string;
  subjectName: string;
  category: GradeCategoryValue;
  score: number;
  title: string | null;
  recordedAtLabel: string;
  recordedAtIso: string;
}

interface AcademicGradesPanelProps {
  subjects: SubjectGradeItem[];
  grades: GradeRecordItem[];
  kkmDefault: number;
}

const CATEGORY_LABELS: Record<GradeCategoryValue, string> = {
  LATIHAN: "Latihan",
  UH: "UH",
  UTS: "UTS",
  UAS: "UAS",
};

const SUBJECT_COLORS = [
  "#D86A4C",
  "#D98A2B",
  "#2E7D5B",
  "#5C768D",
  "#B56576",
  "#8C6D53",
] as const;

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatShortMonthYear(dateKey: string, fallback: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return fallback;
  const yearShort = parts[0].slice(-2);
  const monthIdx = Number(parts[1]) - 1;
  const monthName = SHORT_MONTHS_ID[monthIdx];
  if (!monthName || !yearShort) return fallback;
  return `${monthName} '${yearShort}`;
}

export function AcademicGradesPanel({
  subjects,
  grades,
  kkmDefault,
}: AcademicGradesPanelProps) {
  const [isPending, startTransition] = useTransition();

  // Grade Form Modal
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeRecordItem | null>(
    null
  );
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [category, setCategory] = useState<GradeCategoryValue>("UH");
  const [scoreInput, setScoreInput] = useState("85");
  const [gradeTitle, setGradeTitle] = useState("");

  // Optional PTN Target Modal (single subject)
  const [targetSubject, setTargetSubject] = useState<SubjectGradeItem | null>(
    null
  );
  const [targetInput, setTargetInput] = useState("");

  // All-subjects Target Rapor Modal (moved from /pengaturan)
  const [allTargetsOpen, setAllTargetsOpen] = useState(false);
  const [bulkTargetEdits, setBulkTargetEdits] = useState<Record<string, string>>(
    {}
  );

  // Subject Semester 1-5 Detail Modal
  const [detailSubject, setDetailSubject] = useState<SubjectGradeItem | null>(
    null
  );

  // History list expansion (default 5 latest)
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(5);

  // Subject Management Modal (Add / Edit / Safe Delete)
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectGradeItem | null>(
    null
  );
  const [subjectNameInput, setSubjectNameInput] = useState("");
  const [subjectColorInput, setSubjectColorInput] = useState<string>(
    SUBJECT_COLORS[0]
  );
  const [subjectTargetInput, setSubjectTargetInput] = useState("");

  const gradeSummary = useMemo(
    () =>
      computeGradesSummary(
        subjects,
        grades.map((g) => ({
          subjectId: g.subjectId,
          score: g.score,
          recordedAt: g.recordedAtIso,
        })),
        kkmDefault
      ),
    [subjects, grades, kkmDefault]
  );
  const summaries = gradeSummary.subjects;

  const sortedGrades = useMemo(
    () =>
      [...grades].sort((a, b) =>
        b.recordedAtIso.localeCompare(a.recordedAtIso)
      ),
    [grades]
  );

  const visibleGrades = useMemo(
    () => sortedGrades.slice(0, visibleHistoryCount),
    [sortedGrades, visibleHistoryCount]
  );

  const detailBreakdown = useMemo(() => {
    if (!detailSubject) return null;
    const subjectGrades = grades.filter(
      (g) => g.subjectId === detailSubject.id
    );
    return computeSubjectSemesterBreakdown(
      subjectGrades.map((g) => ({
        score: g.score,
        title: g.title,
        recordedAt: g.recordedAtIso,
      })),
      detailSubject.targetGrade
    );
  }, [detailSubject, grades]);

  const trendPoints = useMemo<GradeTrendPoint[]>(() => {
    if (grades.length === 0) return [];
    const grouped = new Map<
      string,
      { label: string; sum: number; count: number }
    >();

    const sorted = [...grades].sort((a, b) =>
      a.recordedAtIso.localeCompare(b.recordedAtIso)
    );

    for (const g of sorted) {
      const key = g.recordedAtIso.slice(0, 10);
      const existing = grouped.get(key);
      if (existing) {
        existing.sum += g.score;
        existing.count += 1;
      } else {
        grouped.set(key, {
          label: formatShortMonthYear(key, g.recordedAtLabel),
          sum: g.score,
          count: 1,
        });
      }
    }

    return Array.from(grouped.values()).map((entry) => ({
      label: entry.label,
      average: Math.round((entry.sum / entry.count) * 10) / 10,
      count: entry.count,
    }));
  }, [grades]);

  function openNewGrade(preselectSubjectId?: string) {
    setEditingGrade(null);
    setSubjectId(preselectSubjectId ?? subjects[0]?.id ?? "");
    setCategory("UH");
    setScoreInput("85");
    setGradeTitle("");
    setGradeModalOpen(true);
  }

  function openEditGrade(item: GradeRecordItem) {
    setEditingGrade(item);
    setSubjectId(item.subjectId);
    setCategory(item.category);
    setScoreInput(String(item.score));
    setGradeTitle(item.title ?? "");
    setGradeModalOpen(true);
  }

  function handleSaveGrade(e: React.FormEvent) {
    e.preventDefault();
    const numericScore = Number(scoreInput);
    if (Number.isNaN(numericScore) || numericScore < 0 || numericScore > 100) {
      toast.error("Nilai harus antara 0 hingga 100.");
      return;
    }

    startTransition(async () => {
      const payload = {
        ...(editingGrade ? { id: editingGrade.id } : {}),
        subjectId,
        category,
        score: numericScore,
        title: gradeTitle.trim() || null,
      };
      const res = editingGrade
        ? await updateGradeAction(payload)
        : await createGradeAction(payload);

      if (res.success) {
        toast.success(res.message);
        setGradeModalOpen(false);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteGrade(id: string) {
    startTransition(async () => {
      const res = await deleteGradeAction(id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function openTargetModal(sub: SubjectGradeItem) {
    setTargetSubject(sub);
    setTargetInput(sub.targetGrade !== null ? String(sub.targetGrade) : "");
  }

  function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!targetSubject) return;

    const trimmed = targetInput.trim();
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
        id: targetSubject.id,
        name: targetSubject.name,
        colorTag: targetSubject.colorTag,
        targetGrade: parsedTarget,
      });

      if (res.success) {
        toast.success("Target nilai diperbarui.");
        setTargetSubject(null);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleSaveBulkSubjectTarget(sub: SubjectGradeItem) {
    const raw =
      bulkTargetEdits[sub.id] !== undefined
        ? bulkTargetEdits[sub.id]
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

  function openNewSubjectModal() {
    setEditingSubject(null);
    setSubjectNameInput("");
    setSubjectColorInput(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setSubjectTargetInput("");
    setSubjectModalOpen(true);
  }

  function openEditSubjectModal(sub: SubjectGradeItem) {
    setEditingSubject(sub);
    setSubjectNameInput(sub.name);
    setSubjectColorInput(sub.colorTag);
    setSubjectTargetInput(
      sub.targetGrade !== null ? String(sub.targetGrade) : ""
    );
    setSubjectModalOpen(true);
  }

  function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    const name = subjectNameInput.trim();
    if (!name) {
      toast.error("Nama mata pelajaran wajib diisi.");
      return;
    }

    const trimmedTarget = subjectTargetInput.trim();
    const parsedTarget = trimmedTarget === "" ? null : Number(trimmedTarget);
    if (
      parsedTarget !== null &&
      (Number.isNaN(parsedTarget) || parsedTarget < 0 || parsedTarget > 100)
    ) {
      toast.error("Target nilai harus 0–100 atau dikosongkan.");
      return;
    }

    startTransition(async () => {
      const res = await upsertSubjectAction({
        ...(editingSubject ? { id: editingSubject.id } : {}),
        name,
        colorTag: subjectColorInput,
        targetGrade: parsedTarget,
      });

      if (res.success) {
        toast.success(res.message);
        setSubjectModalOpen(false);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteSubject(id: string) {
    startTransition(async () => {
      const res = await deleteSubjectAction(id);
      if (res.success) {
        toast.success(res.message);
        if (editingSubject?.id === id) {
          setSubjectModalOpen(false);
        }
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <GraduationCap className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Rekap Nilai
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Target / KKM diatur per mata pelajaran
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAllTargetsOpen(true)}
            disabled={subjects.length === 0}
            className="min-h-[44px] px-3 rounded-full border border-edge bg-card hover:bg-surface-container-low text-xs font-semibold text-ink flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Target className="h-4 w-4 text-primary shrink-0" />
            <span>Atur Target Rapor</span>
          </button>

          <button
            type="button"
            onClick={openNewSubjectModal}
            className="min-h-[44px] px-3.5 rounded-full border border-edge bg-card hover:bg-surface-container-low text-xs font-semibold text-ink flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-primary shrink-0" />
            <span>Mapel</span>
          </button>

          <button
            type="button"
            onClick={() => openNewGrade()}
            disabled={subjects.length === 0}
            className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Nilai</span>
          </button>
        </div>
      </div>

      {/* Overall Summary Card (only when >= 1 grade exists) */}
      {gradeSummary.overallAverage !== null && (
        <div className="rounded-2xl border border-edge bg-card px-4 py-3 shadow-xs grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-medium text-ink-muted truncate">
              Rata-rata Gabungan
            </p>
            <p className="text-xl font-bold text-ink tabular-nums">
              {gradeSummary.overallAverage}
            </p>
            <p className="text-[11px] text-ink-secondary tabular-nums truncate">
              {gradeSummary.gradedSubjectCount} mapel dinilai
            </p>
          </div>
          <div className="min-w-0 space-y-0.5 border-l border-edge/70 pl-3">
            <p className="text-[11px] font-medium text-ink-muted truncate">
              Target PTN
            </p>
            {gradeSummary.ptnDiff !== null &&
            gradeSummary.ptnTargetAverage !== null ? (
              <>
                <p
                  className={`text-xl font-bold tabular-nums ${
                    gradeSummary.ptnDiff >= 0 ? "text-success" : "text-warning"
                  }`}
                >
                  {gradeSummary.ptnDiff >= 0 ? "+" : ""}
                  {gradeSummary.ptnDiff}
                </p>
                <p className="text-[11px] text-ink-secondary tabular-nums truncate">
                  Target avg {gradeSummary.ptnTargetAverage}
                </p>
              </>
            ) : (
              <p className="text-xs text-ink-secondary pt-1 leading-snug">
                Atur target PTN di kartu mapel
              </p>
            )}
          </div>
        </div>
      )}

      {/* Chronological Grade Trend Chart (Recharts, lazy-loaded) */}
      {trendPoints.length >= 2 && <GradesTrendChart points={trendPoints} />}

      {/* Per-Subject Summary Cards */}
      {summaries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-ink-secondary">
            Belum ada mata pelajaran.
          </p>
          <button
            type="button"
            onClick={openNewSubjectModal}
            className="min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary cursor-pointer"
          >
            + Tambah Mapel Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {summaries.map((item) => {
            const subjectObj = subjects.find((s) => s.id === item.subjectId);
            const isEmpty = item.gradeCount === 0;

            if (isEmpty) {
              return (
                <div
                  key={item.subjectId}
                  className="rounded-2xl border border-edge bg-card px-3.5 py-2 shadow-xs flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => subjectObj && setDetailSubject(subjectObj)}
                    className="min-h-[44px] flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.colorTag }}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-ink truncate">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-ink-muted truncate">
                        {item.targetGrade !== null
                          ? `Belum ada nilai • Target ${item.targetGrade}`
                          : "Belum ada nilai"}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
                  </button>

                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        subjectObj && openEditSubjectModal(subjectObj)
                      }
                      aria-label={`Kelola mapel ${item.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewGrade(item.subjectId)}
                      className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer whitespace-nowrap"
                    >
                      + Nilai
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.subjectId}
                className="rounded-2xl border border-edge bg-card p-4 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => subjectObj && setDetailSubject(subjectObj)}
                    className="min-h-[44px] -my-2 flex items-center justify-between gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.colorTag }}
                      />
                      <span className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-ink truncate">
                          {item.name}
                        </h3>
                        <span className="text-[10px] font-medium text-ink-muted flex items-center gap-0.5">
                          <span>Lihat Semester 1–5</span>
                          <ChevronRight className="h-3 w-3 shrink-0" />
                        </span>
                      </span>
                    </span>
                    <span className="text-base font-bold text-ink tabular-nums shrink-0">
                      {item.averageScore}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      subjectObj && openEditSubjectModal(subjectObj)
                    }
                    aria-label={`Kelola mapel ${item.name}`}
                    className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs tabular-nums">
                  <span className="text-ink-secondary">
                    {item.gradeCount} nilai
                  </span>
                  {item.targetGrade !== null && item.diffFromTarget !== null && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span
                        className={
                          item.diffFromTarget >= 0
                            ? "text-success font-medium"
                            : "text-danger font-medium"
                        }
                      >
                        {item.diffFromTarget >= 0
                          ? "Di atas target"
                          : "Di bawah target"}
                      </span>
                    </>
                  )}
                  {item.trend && item.trendDelta !== null && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span
                        className={`inline-flex items-center gap-0.5 font-medium shrink-0 ${
                          item.trend === "up"
                            ? "text-success"
                            : item.trend === "down"
                            ? "text-danger"
                            : "text-ink-muted"
                        }`}
                      >
                        {item.trend === "up" ? (
                          <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                        ) : item.trend === "down" ? (
                          <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Minus className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {item.trendDelta > 0 ? "+" : ""}
                          {item.trendDelta}
                        </span>
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-edge/60">
                  {item.targetGrade !== null ? (
                    <button
                      type="button"
                      onClick={() => subjectObj && openTargetModal(subjectObj)}
                      className="min-h-[44px] text-xs font-medium text-ink-secondary hover:text-ink flex items-center gap-1.5 tabular-nums cursor-pointer"
                    >
                      <Target className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>
                        Target {item.targetGrade}
                        {item.diffFromTarget !== null &&
                          ` (${item.diffFromTarget >= 0 ? "+" : ""}${
                            item.diffFromTarget
                          })`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => subjectObj && openTargetModal(subjectObj)}
                      className="min-h-[44px] text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Target className="h-3.5 w-3.5 shrink-0" />
                      <span>Atur Target PTN</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openNewGrade(item.subjectId)}
                    className="min-h-[44px] px-2.5 text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    + Nilai
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Grade History List (Default 5 Latest + Expand/Collapse) */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">Riwayat Nilai</h3>
          <span className="text-xs text-ink-muted tabular-nums">
            {sortedGrades.length} catatan
          </span>
        </div>

        {sortedGrades.length === 0 ? (
          <p className="text-xs text-ink-muted py-5 text-center">
            Belum ada catatan nilai. Catat hasil latihan atau ulanganmu untuk memantau perkembangan.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-edge/70">
              {visibleGrades.map((g) => (
                <li
                  key={g.id}
                  className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-ink truncate">
                      {g.title ||
                        `${g.subjectName} — ${CATEGORY_LABELS[g.category]}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-secondary leading-snug">
                      <span>{g.subjectName}</span>
                      <span aria-hidden="true">•</span>
                      <span className="shrink-0">
                        {CATEGORY_LABELS[g.category]}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="shrink-0 tabular-nums">
                        {g.recordedAtLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums mr-1 ${(() => {
                        const subjTarget = subjects.find(
                          (s) => s.id === g.subjectId
                        )?.targetGrade;
                        if (subjTarget === null || subjTarget === undefined) {
                          return "text-ink";
                        }
                        return g.score >= subjTarget
                          ? "text-success"
                          : "text-danger";
                      })()}`}
                    >
                      {g.score}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditGrade(g)}
                      aria-label="Edit nilai"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGrade(g.id)}
                      disabled={isPending}
                      aria-label="Hapus nilai"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {(sortedGrades.length > visibleHistoryCount ||
              visibleHistoryCount > 5) && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 border-t border-edge/60">
                {sortedGrades.length > visibleHistoryCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleHistoryCount((prev) => prev + 10)}
                    className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer"
                  >
                    Lihat Lebih Lanjut (+
                    {sortedGrades.length - visibleHistoryCount} lainnya)
                  </button>
                )}

                {visibleHistoryCount > 5 && (
                  <button
                    type="button"
                    onClick={() => setVisibleHistoryCount(5)}
                    className="min-h-[44px] px-4 rounded-full border border-edge bg-card hover:bg-surface-container-low text-xs font-semibold text-ink-secondary cursor-pointer"
                  >
                    Tampilkan Ringkas (5 Terbaru)
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Add/Edit Grade */}
      <CenterModal
        isOpen={gradeModalOpen}
        title={editingGrade ? "Edit Nilai" : "Catat Nilai Baru"}
        onClose={() => setGradeModalOpen(false)}
        closeLabel="Tutup form nilai"
        footer={
          <button
            type="submit"
            form="grade-form-modal"
            disabled={isPending}
            className="w-full min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Menyimpan..." : "Simpan Nilai"}
          </button>
        }
      >
        <form id="grade-form-modal" onSubmit={handleSaveGrade} className="space-y-3.5">

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Mata Pelajaran
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as GradeCategoryValue)
                  }
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
                >
                  <option value="LATIHAN">Latihan / Tugas</option>
                  <option value="UH">UH (Ulangan Harian)</option>
                  <option value="UTS">UTS</option>
                  <option value="UAS">UAS</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Skor (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  required
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
                />
              </div>
            </div>

            <input
              type="text"
              maxLength={100}
              value={gradeTitle}
              onChange={(e) => setGradeTitle(e.target.value)}
              placeholder="Materi / keterangan (contoh: Bab 4 Termokimia)"
              className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
            />

        </form>
      </CenterModal>

      {/* Modal Target / KKM Per Mapel */}
      <CenterModal
        isOpen={Boolean(targetSubject)}
        title={
          targetSubject ? `Target / KKM: ${targetSubject.name}` : "Target Mapel"
        }
        onClose={() => setTargetSubject(null)}
        closeLabel="Tutup target nilai"
        maxWidthClass="max-w-sm"
        footer={
          <button
            type="submit"
            form="target-form-modal"
            disabled={isPending}
            className="w-full min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Menyimpan..." : "Simpan Target"}
          </button>
        }
      >
        <form id="target-form-modal" onSubmit={handleSaveTarget} className="space-y-3">
          <p className="text-xs text-ink-secondary">
            Isi patokan KKM atau target nilai PTN khusus untuk mapel ini, atau kosongkan bila belum ditentukan.
          </p>

          <input
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            placeholder="Contoh: 82 (kosongkan untuk hapus)"
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
          />
        </form>
      </CenterModal>

      {/* Modal Detail Nilai per Mapel (Semester 1–5) */}
      <CenterModal
        isOpen={Boolean(detailSubject)}
        title={detailSubject?.name ?? "Detail Nilai"}
        onClose={() => setDetailSubject(null)}
        closeLabel="Tutup detail nilai semester"
        maxWidthClass="max-w-sm"
        headerIcon={<GraduationCap className="h-5 w-5 text-primary shrink-0" />}
        footer={
          detailSubject ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const sub = detailSubject;
                  setDetailSubject(null);
                  openTargetModal(sub);
                }}
                className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
              >
                Atur Target
              </button>
              <button
                type="button"
                onClick={() => {
                  const subId = detailSubject.id;
                  setDetailSubject(null);
                  openNewGrade(subId);
                }}
                className="min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold cursor-pointer"
              >
                + Tambah Nilai
              </button>
            </div>
          ) : null
        }
      >
        {detailSubject && detailBreakdown && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-edge bg-surface-container-low px-2.5 py-2.5 text-center">
                <p className="text-[10px] text-ink-muted">Rata-rata</p>
                <p className="text-base font-bold text-ink tabular-nums">
                  {detailBreakdown.overallAverage ?? "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-edge bg-surface-container-low px-2.5 py-2.5 text-center">
                <p className="text-[10px] text-ink-muted">Tertinggi</p>
                <p className="text-base font-bold text-ink tabular-nums">
                  {detailBreakdown.highestScore ?? "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-edge bg-surface-container-low px-2.5 py-2.5 text-center">
                <p className="text-[10px] text-ink-muted">Target</p>
                <p className="text-base font-bold text-primary tabular-nums">
                  {detailBreakdown.targetGrade ?? "—"}
                </p>
              </div>
            </div>

            {detailBreakdown.targetGrade !== null &&
              detailBreakdown.diffFromTarget !== null && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-semibold text-center tabular-nums ${
                    detailBreakdown.isTargetMet
                      ? "bg-success/12 text-success"
                      : "bg-warning/15 text-warning"
                  }`}
                >
                  {detailBreakdown.isTargetMet
                    ? `Tercapai (+${detailBreakdown.diffFromTarget} poin dari target)`
                    : `Kurang ${Math.abs(detailBreakdown.diffFromTarget)} poin dari target`}
                </p>
              )}

            <ul className="divide-y divide-edge/60 rounded-2xl border border-edge bg-surface-container-low/70 overflow-hidden">
              {detailBreakdown.semesters.map((sem) => {
                const isEmptySem = sem.averageScore === null;
                const scoreColor =
                  isEmptySem || detailBreakdown.targetGrade === null
                    ? isEmptySem
                      ? "text-ink-muted"
                      : "text-ink"
                    : sem.averageScore! >= detailBreakdown.targetGrade
                    ? "text-success"
                    : "text-danger";

                return (
                  <li
                    key={sem.semester}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-ink">
                        {sem.label}
                      </p>
                      <p className="text-[10px] text-ink-muted tabular-nums">
                        {isEmptySem
                          ? "Belum ada"
                          : sem.gradeCount === 1
                          ? "1 catatan nilai"
                          : `Rata-rata dari ${sem.gradeCount} catatan`}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${scoreColor}`}
                    >
                      {isEmptySem ? "—" : sem.averageScore}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CenterModal>

      {/* Modal Atur Target Nilai Rapor Semua Mapel */}
      <CenterModal
        isOpen={allTargetsOpen}
        title="Target Nilai Rapor"
        onClose={() => setAllTargetsOpen(false)}
        closeLabel="Tutup target nilai rapor"
        maxWidthClass="max-w-md"
        headerIcon={<Target className="h-5 w-5 text-primary shrink-0" />}
      >
        <div className="space-y-3">
          <p className="text-xs text-ink-secondary leading-relaxed">
            Isi patokan KKM atau target rapor PTN per mata pelajaran (0–100), atau kosongkan bila belum ditentukan.
          </p>

          <ul className="space-y-2 max-h-[55dvh] overflow-y-auto pr-0.5">
            {subjects.map((sub) => {
              const currentVal =
                bulkTargetEdits[sub.id] !== undefined
                  ? bulkTargetEdits[sub.id]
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
                    <span className="text-xs font-semibold text-ink leading-snug truncate">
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
                        setBulkTargetEdits((prev) => ({
                          ...prev,
                          [sub.id]: e.target.value,
                        }))
                      }
                      aria-label={`Target nilai ${sub.name}`}
                      placeholder="Target"
                      className="w-20 min-h-[44px] rounded-xl border border-edge bg-card px-2.5 text-xs text-ink tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSaveBulkSubjectTarget(sub)}
                      className="min-h-[44px] px-3 rounded-xl bg-card border border-edge hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer disabled:opacity-50"
                    >
                      Simpan
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </CenterModal>

      {/* Modal Tambah / Edit / Hapus Mapel */}
      <CenterModal
        isOpen={subjectModalOpen}
        title={editingSubject ? "Edit Mapel" : "Tambah Mapel Baru"}
        onClose={() => setSubjectModalOpen(false)}
        closeLabel="Tutup form mapel"
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex items-center gap-2">
            {editingSubject && (
              <button
                type="button"
                onClick={() => handleDeleteSubject(editingSubject.id)}
                disabled={isPending}
                aria-label="Hapus mata pelajaran"
                className="min-h-[46px] px-4 rounded-full border border-danger/40 text-danger hover:bg-danger/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>Hapus</span>
              </button>
            )}

            <button
              type="submit"
              form="subject-form-modal"
              disabled={isPending}
              className="flex-1 min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
            >
              {isPending
                ? "Menyimpan..."
                : editingSubject
                ? "Simpan Mapel"
                : "Tambah Mapel"}
            </button>
          </div>
        }
      >
        <form id="subject-form-modal" onSubmit={handleSaveSubject} className="space-y-3.5">

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Nama Mata Pelajaran
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={subjectNameInput}
                onChange={(e) => setSubjectNameInput(e.target.value)}
                placeholder="Contoh: Bahasa Jawa"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-ink-secondary block">
                Warna Penanda
              </label>
              <div className="flex items-center gap-2">
                {SUBJECT_COLORS.map((color) => {
                  const selected = subjectColorInput === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSubjectColorInput(color)}
                      aria-label={`Pilih warna ${color}`}
                      aria-pressed={selected}
                      className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                        selected
                          ? "border-ink bg-surface-container"
                          : "border-transparent hover:bg-surface-container-low"
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                KKM / Target Nilai Mapel (opsional)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={subjectTargetInput}
                onChange={(e) => setSubjectTargetInput(e.target.value)}
                placeholder="Contoh: 78 (kosongkan jika belum ada)"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
              />
            </div>
        </form>
      </CenterModal>
    </section>
  );
}
