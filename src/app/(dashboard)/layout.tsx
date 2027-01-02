import fs from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { getCachedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FloatingBottomNav } from "@/components/navigation/FloatingBottomNav";
import { AppMotionProvider } from "@/components/providers/AppMotionProvider";
import { buildAvailableBgmTracks } from "@/lib/bgm-tracks";
import { LabProvider } from "@/components/lab/LabProvider";
import { CommandPaletteHost } from "@/components/lab/CommandPaletteHost";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCachedSession();
  if (!session?.user) {
    redirect("/login");
  }

  const subjects = await prisma.subject.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, colorTag: true },
  });

  const hasBundledMascotRiv = fs.existsSync(
    path.join(process.cwd(), "public", "rive", "lumo-mascot.riv")
  );
  const availableBgmTracks = buildAvailableBgmTracks((filename) =>
    fs.existsSync(path.join(process.cwd(), "public", "audio", filename))
  );

  return (
    <AppMotionProvider>
      <LabProvider
        hasBundledMascotRiv={hasBundledMascotRiv}
        availableBgmTracks={availableBgmTracks}
      >
        <div className="min-h-screen bg-surface text-ink">
          <main className="mx-auto max-w-2xl px-4 pt-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
            {children}
          </main>
          <FloatingBottomNav subjects={subjects} />
          <CommandPaletteHost />
        </div>
      </LabProvider>
    </AppMotionProvider>
  );
}
