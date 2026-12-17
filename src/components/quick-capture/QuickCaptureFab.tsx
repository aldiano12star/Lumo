"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import type { ScheduleForSuggestion } from "@/lib/academic-helpers";
import {
  QuickCaptureDrawer,
  type QuickCaptureSubject,
} from "@/components/quick-capture/QuickCaptureDrawer";

interface QuickCaptureFabProps {
  subjects?: QuickCaptureSubject[];
  schedules?: ScheduleForSuggestion[];
}

function QuickCaptureFabInner({
  subjects = [],
  schedules = [],
}: QuickCaptureFabProps) {
  const searchParams = useSearchParams();
  const initialCapture = searchParams.get("capture");
  const [isOpen, setIsOpen] = useState(
    initialCapture === "ai" || initialCapture === "manual"
  );
  const [drawerKey, setDrawerKey] = useState(0);

  function openDrawer() {
    setDrawerKey((k) => k + 1);
    setIsOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label="Quick Capture"
        className="fixed bottom-24 right-4 sm:right-6 z-40 h-14 px-5 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover shadow-lg flex items-center gap-2 font-semibold active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="h-5 w-5 shrink-0" />
        <span>Quick Capture</span>
      </button>

      <QuickCaptureDrawer
        key={drawerKey}
        isOpen={isOpen}
        initialTab={initialCapture === "manual" ? "manual" : "ai"}
        subjects={subjects}
        schedules={schedules}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

export function QuickCaptureFab(props: QuickCaptureFabProps) {
  return (
    <Suspense fallback={null}>
      <QuickCaptureFabInner {...props} />
    </Suspense>
  );
}
