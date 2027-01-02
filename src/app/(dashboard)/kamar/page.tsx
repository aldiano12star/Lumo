import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { getCachedSession } from "@/lib/auth";
import { getKamarSummary } from "@/server/queries/kamar-summary";
import {
  KamarHubClient,
  type KamarTabId,
} from "@/components/kamar/KamarHubClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Kamar Lumo",
};

export default async function KamarPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const session = await getCachedSession();
  if (!session?.user?.email) {
    redirect("/login");
  }

  const sp = await searchParams;
  const rawTab = Array.isArray(sp?.tab) ? sp.tab[0] : sp?.tab;
  const initialTab: KamarTabId = rawTab === "kartu" ? "kartu" : "kamar";

  const { rpgProgress, achievementStats } = await getKamarSummary(new Date());

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="Kembali ke Beranda"
          className="min-h-[44px] min-w-[44px] -ml-2 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
            Kamar Lumo
          </h1>
          <p className="text-xs text-ink-muted truncate">
            Dekorasi kamar cozy &amp; koleksi kartu pencapaian 3D
          </p>
        </div>
      </header>

      <KamarHubClient
        initialTab={initialTab}
        rpgProgress={rpgProgress}
        achievementStats={achievementStats}
      />
    </div>
  );
}
