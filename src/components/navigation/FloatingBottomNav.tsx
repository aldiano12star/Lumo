"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  CheckSquare,
  Newspaper,
  Sparkles,
  Wallet,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Hari Ini", icon: Sun },
  { href: "/tugas", label: "Tugas", icon: CheckSquare },
  { href: "/kabar", label: "Kabar", icon: Newspaper },
  { href: "/habit", label: "Habit", icon: Sparkles },
  { href: "/keuangan", label: "Keuangan", icon: Wallet },
] as const;

export function FloatingBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-40 rounded-full border border-edge bg-card/80 backdrop-blur-xl shadow-lg px-2 py-1.5"
    >
      <ul className="grid grid-cols-5 items-center gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`min-h-[44px] rounded-full flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive
                    ? "text-primary font-semibold"
                    : "text-ink-muted hover:text-ink-secondary"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {label}
                </span>
                {isActive && (
                  <span
                    className="h-0.5 w-4 rounded-full bg-primary mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
