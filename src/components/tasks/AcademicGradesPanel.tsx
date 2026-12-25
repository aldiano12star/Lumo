"use client";

import { useMemo, useState, useTransition } from "react";
import { GraduationCap, Pencil, Plus, Target, Trash2, X } from "lucide-react";
import { calculateSubjectGradeSummaries } from "@/lib/academic-helpers";
import {
  createGradeAction,
  deleteGradeAction,
  updateGradeAction,
  upsertSubjectAction,
} from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";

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

  // Optional PTN Target Modal
  const [targetSubject, setTargetSubject] = useState<SubjectGradeItem | null>(
    null
  );
  const [targetInput, setTargetInput] = useState("");

  const summaries = useMemo(
    () => calculateSubjectGradeSummaries(subjects, grades, kkmDefault),
    [subjects, grades, kkmDefault]
  );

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

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <GraduationCap className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Rekap Nilai &amp; Target PTN
            </h2>
            <p className="text-xs text-ink-muted tabular-nums truncate">
              Patokan KKM umum: {kkmDefault}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openNewGrade()}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Catat Nilai</span>
        </button>
      </div>

      {/* Per-Subject Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {summaries.map((item) => {
          const subjectObj = subjects.find((s) => s.id === item.subjectId);
          return (
            <div
              key={item.subjectId}
              className="rounded-2xl border border-edge bg-card p-4 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.colorTag }}
                  />
                  <h3 className="text-sm font-bold text-ink truncate">
                    {item.name}
                  </h3>
                </div>
                <span className="text-base font-bold text-ink tabular-nums shrink-0">
                  {item.averageScore !== null ? item.averageScore : "—"}
                </span>
              </div>

              <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs tabular-nums">
                <span className="text-ink-secondary">
                  {item.gradeCount} nilai
                </span>
                <span aria-hidden="true">•</span>
                {item.meetsKkm !== null ? (
                  <span
                    className={
                      item.meetsKkm ? "text-success font-medium" : "text-danger font-medium"
                    }
                  >
                    {item.meetsKkm ? "Di atas KKM" : "Di bawah KKM"}
                  </span>
                ) : (
                  <span className="text-ink-muted">Belum ada nilai</span>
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

      {/* Grade History List */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">Riwayat Nilai</h3>
          <span className="text-xs text-ink-muted tabular-nums">
            {grades.length} catatan
          </span>
        </div>

        {grades.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            Belum ada catatan nilai. Catat hasil latihan atau ulanganmu untuk memantau perkembangan.
          </p>
        ) : (
          <ul className="divide-y divide-edge/70">
            {grades.map((g) => (
              <li
                key={g.id}
                className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-semibold text-ink truncate">
                    {g.title || `${g.subjectName} — ${CATEGORY_LABELS[g.category]}`}
                  </p>
                  <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-secondary">
                    <span className="truncate">{g.subjectName}</span>
                    <span aria-hidden="true">•</span>
                    <span className="shrink-0">{CATEGORY_LABELS[g.category]}</span>
                    <span aria-hidden="true">•</span>
                    <span className="shrink-0 tabular-nums">
                      {g.recordedAtLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <span
                    className={`text-sm font-bold tabular-nums mr-1 ${
                      g.score >= kkmDefault ? "text-success" : "text-danger"
                    }`}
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
        )}
      </div>

      {/* Modal Add/Edit Grade */}
      {gradeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Form Nilai Akademik"
        >
          <form
            onSubmit={handleSaveGrade}
            className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink">
                {editingGrade ? "Edit Nilai" : "Catat Nilai Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setGradeModalOpen(false)}
                aria-label="Tutup form nilai"
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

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

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Menyimpan..." : "Simpan Nilai"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Target PTN Opsional */}
      {targetSubject && (
        <div
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Atur Target Nilai Pribadi"
        >
          <form
            onSubmit={handleSaveTarget}
            className="w-full sm:max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink truncate">
                Target Nilai: {targetSubject.name}
              </h3>
              <button
                type="button"
                onClick={() => setTargetSubject(null)}
                aria-label="Tutup target nilai"
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-ink-secondary">
              Opsional: isi target nilai pribadi untuk persiapan jurusan PTN, atau kosongkan bila belum ditentukan.
            </p>

            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="Contoh: 88 (kosongkan untuk hapus)"
              className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Menyimpan..." : "Simpan Target"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
