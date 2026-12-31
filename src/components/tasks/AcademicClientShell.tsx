"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { m } from "motion/react";
import {
  TaskMemoGrid,
  type TaskCardItem,
} from "@/components/tasks/TaskMemoGrid";
import { TaskFormDrawer } from "@/components/tasks/TaskFormDrawer";
import {
  WeeklyScheduleStrip,
  type WeekDayStripItem,
  type WeeklyScheduleItem,
} from "@/components/tasks/WeeklyScheduleStrip";
import {
  AcademicGradesPanel,
  type GradeRecordItem,
  type SubjectGradeItem,
} from "@/components/tasks/AcademicGradesPanel";

type SubTab = "tugas" | "jadwal" | "nilai";

interface AcademicClientShellProps {
  tasks: TaskCardItem[];
  subjects: SubjectGradeItem[];
  schedules: WeeklyScheduleItem[];
  grades: GradeRecordItem[];
  weekDays: WeekDayStripItem[];
  todayDayOfWeek: number;
  dueDateKeys: string[];
  kkmDefault: number;
}

function parseSubTab(param: string | null): SubTab {
  if (param === "jadwal") return "jadwal";
  if (param === "nilai") return "nilai";
  return "tugas";
}

function AcademicClientInner({
  tasks,
  subjects,
  schedules,
  grades,
  weekDays,
  todayDayOfWeek,
  dueDateKeys,
  kkmDefault,
}: AcademicClientShellProps) {
  const searchParams = useSearchParams();
  const [activeSubTab, setActiveSubTab] = useState<SubTab>(
    parseSubTab(searchParams.get("tab"))
  );
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(
    searchParams.get("new") === "1"
  );
  const [editingTask, setEditingTask] = useState<TaskCardItem | null>(null);
  const [drawerKey, setDrawerKey] = useState(0);

  function openCreateTask() {
    setEditingTask(null);
    setDrawerKey((k) => k + 1);
    setTaskDrawerOpen(true);
  }

  function openEditTask(task: TaskCardItem) {
    setEditingTask(task);
    setDrawerKey((k) => k + 1);
    setTaskDrawerOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* 3 Sub-Tabs: Tugas | Jadwal | Nilai (sliding pill) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1">
        {(
          [
            { id: "tugas", label: "Tugas" },
            { id: "jadwal", label: "Jadwal" },
            { id: "nilai", label: "Nilai" },
          ] as const
        ).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`relative min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                active ? "text-primary" : "text-ink-secondary hover:text-ink"
              }`}
            >
              {active && (
                <m.span
                  layoutId="academic-subtab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-card shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === "tugas" && (
        <TaskMemoGrid
          tasks={tasks}
          subjects={subjects}
          onCreateTask={openCreateTask}
          onEditTask={openEditTask}
        />
      )}

      {activeSubTab === "jadwal" && (
        <WeeklyScheduleStrip
          weekDays={weekDays}
          todayDayOfWeek={todayDayOfWeek}
          dueDateKeys={dueDateKeys}
          schedules={schedules}
          subjects={subjects}
        />
      )}

      {activeSubTab === "nilai" && (
        <AcademicGradesPanel
          subjects={subjects}
          grades={grades}
          kkmDefault={kkmDefault}
        />
      )}

      <TaskFormDrawer
        key={drawerKey}
        isOpen={taskDrawerOpen}
        editingTask={editingTask}
        subjects={subjects}
        schedules={schedules.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          isActive: true,
          subjectId: s.subjectId,
        }))}
        onClose={() => setTaskDrawerOpen(false)}
      />
    </div>
  );
}

export function AcademicClientShell(props: AcademicClientShellProps) {
  return (
    <Suspense fallback={null}>
      <AcademicClientInner {...props} />
    </Suspense>
  );
}
