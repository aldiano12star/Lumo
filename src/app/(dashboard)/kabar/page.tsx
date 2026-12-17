import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { briefingNewsItemSchema } from "@/lib/validations/quickCapture.schema";
import {
  KabarClientView,
  type BriefingEdition,
  type KabarNewsItem,
} from "@/components/news/KabarClientView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Kabar Pagi",
};

function formatDateKeyLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export default async function KabarPage() {
  const [briefings, topics] = await Promise.all([
    prisma.dailyBriefing.findMany({
      orderBy: { dateKey: "desc" },
      take: 14,
    }),
    prisma.newsTopic.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { name: true },
    }),
  ]);

  const editions: BriefingEdition[] = briefings.map((b) => {
    const rawItems = Array.isArray(b.items) ? b.items : [];
    const items: KabarNewsItem[] = rawItems
      .map((item) => briefingNewsItemSchema.safeParse(item))
      .filter((parsed) => parsed.success)
      .map((parsed) => parsed.data);

    return {
      id: b.id,
      dateKey: b.dateKey,
      dateLabel: formatDateKeyLabel(b.dateKey),
      lumoSummary: b.lumoSummary,
      taskHighlight: b.taskHighlight,
      items,
      isRead: b.isRead,
    };
  });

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
              Kabar &amp; Briefing AI
            </h1>
            <p className="text-xs text-ink-muted truncate">
              Majalah pagi terkurasi sesuai topik pilihanmu
            </p>
          </div>
        </div>
      </header>

      <KabarClientView
        editions={editions}
        topicNames={topics.map((t) => t.name)}
      />
    </div>
  );
}
