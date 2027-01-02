"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { m } from "motion/react";
import { Sun, CheckSquare, Mic, Sparkles, Wallet } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import type { QuickCaptureSubject } from "@/components/quick-capture/QuickCaptureDrawer";

const QuickCaptureDrawer = dynamic(
  () =>
    import("@/components/quick-capture/QuickCaptureDrawer").then(
      (mod) => mod.QuickCaptureDrawer
    ),
  { ssr: false }
);

interface FloatingBottomNavProps {
  subjects?: QuickCaptureSubject[];
}

const LEFT_ITEMS = [
  { href: "/", label: "Hari Ini", icon: Sun },
  { href: "/tugas", label: "Tugas", icon: CheckSquare },
] as const;

const RIGHT_ITEMS = [
  { href: "/habit", label: "Habit", icon: Sparkles },
  { href: "/keuangan", label: "Keuangan", icon: Wallet },
] as const;

function FloatingBottomNavInner({ subjects = [] }: FloatingBottomNavProps) {
  const { playSfx } = useLab();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialCapture = searchParams.get("capture");

  const [isOpen, setIsOpen] = useState(
    initialCapture === "ai" ||
      initialCapture === "manual" ||
      initialCapture === "ocr"
  );
  const [initialMode, setInitialMode] = useState<"voice" | "ocr">(
    initialCapture === "ocr" ? "ocr" : "voice"
  );
  const [drawerKey, setDrawerKey] = useState(0);

  function openDrawer(mode: "voice" | "ocr" = "voice") {
    playSfx("tap");
    setInitialMode(mode);
    setDrawerKey((k) => k + 1);
    setIsOpen(true);
  }

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: "voice" | "ocr" }>).detail;
      openDrawer(detail?.mode === "ocr" ? "ocr" : "voice");
    };
    window.addEventListener("lumo:open-quick-capture", handleOpen);
    return () =>
      window.removeEventListener("lumo:open-quick-capture", handleOpen);
  }, []);

  function renderNavLink(href: string, label: string, Icon: typeof Sun) {
    const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);

    return (
      <li key={href}>
        <Link
          href={href}
          prefetch={true}
          data-sfx="custom"
          onClick={() => {
            if (!isActive) playSfx("tap");
          }}
          aria-current={isActive ? "page" : undefined}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 transition-all duration-150 active:scale-[0.96] ${
            isActive
              ? "text-primary font-semibold"
              : "text-ink-muted hover:text-ink-secondary"
          }`}
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className="text-[11px] leading-none whitespace-nowrap">
            {label}
          </span>
          <span className="relative h-0.5 w-5 mt-0.5 flex items-center justify-center">
            {isActive && (
              <m.span
                layoutId="bottom-nav-indicator"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="h-0.5 w-5 rounded-full bg-primary block"
                aria-hidden="true"
              />
            )}
          </span>
        </Link>
      </li>
    );
  }

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-card pb-[env(safe-area-inset-bottom,0px)]"
      >
        <ul className="mx-auto max-w-md grid grid-cols-5 items-center px-2 py-1.5">
          {LEFT_ITEMS.map(({ href, label, icon }) =>
            renderNavLink(href, label, icon)
          )}

          <li className="flex justify-center">
            <m.button
              type="button"
              data-sfx="custom"
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 24 }}
              onClick={() => openDrawer("voice")}
              aria-label="Buka Quick Capture"
              className="-mt-4 h-12 w-12 min-h-[48px] min-w-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover shadow-md flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <Mic className="h-5 w-5 shrink-0" />
            </m.button>
          </li>

          {RIGHT_ITEMS.map(({ href, label, icon }) =>
            renderNavLink(href, label, icon)
          )}
        </ul>
      </nav>

      {isOpen && (
        <QuickCaptureDrawer
          key={drawerKey}
          isOpen={isOpen}
          subjects={subjects}
          initialMode={initialMode}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

export function FloatingBottomNav(props: FloatingBottomNavProps) {
  return (
    <Suspense fallback={null}>
      <FloatingBottomNavInner {...props} />
    </Suspense>
  );
}
