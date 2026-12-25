import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FloatingBottomNav } from "@/components/navigation/FloatingBottomNav";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const [subjects, schedules] = await Promise.all([
    prisma.subject.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, colorTag: true },
    }),
    prisma.weeklySchedule.findMany({
      where: { isActive: true },
      select: {
        id: true,
        dayOfWeek: true,
        startTime: true,
        isActive: true,
        subjectId: true,
      },
    }),
  ]);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </main>
      <FloatingBottomNav subjects={subjects} schedules={schedules} />
    </div>
  );
}
