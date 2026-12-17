import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SettingsClientView,
  type SettingsProfile,
} from "@/components/settings/SettingsClientView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pengaturan",
};

export default async function PengaturanPage() {
  const [session, profile, schedules, topics, subjects] = await Promise.all([
    auth(),
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
    }),
    prisma.notificationSchedule.findMany({
      orderBy: { slotType: "asc" },
    }),
    prisma.newsTopic.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.subject.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, colorTag: true, targetGrade: true },
    }),
  ]);

  const themePref =
    profile?.themePreference === "light" || profile?.themePreference === "dark"
      ? profile.themePreference
      : "system";

  const safeProfile: SettingsProfile = {
    email:
      session?.user?.email ??
      profile?.email ??
      process.env.ALLOWED_USER_EMAIL ??
      "fauzan@example.com",
    name: profile?.name ?? "Fauzan",
    kkmDefault: profile?.kkmDefault ?? 75,
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
    telegramChatId: profile?.telegramChatId ?? null,
    telegramEnabled: profile?.telegramEnabled ?? false,
    pushEnabled: profile?.pushEnabled ?? true,
    themePreference: themePref,
  };

  return (
    <div className="space-y-4 animate-page-enter">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
              Pengaturan Lumo
            </h1>
            <p className="text-xs text-ink-muted truncate">
              Jadwal pengingat, kanal notifikasi, topik kabar &amp; target nilai
            </p>
          </div>
        </div>
      </header>

      <SettingsClientView
        profile={safeProfile}
        schedules={schedules}
        topics={topics}
        subjects={subjects}
        vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
      />
    </div>
  );
}
