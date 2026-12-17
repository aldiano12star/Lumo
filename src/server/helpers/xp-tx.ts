import { Prisma } from "@prisma/client";
import { calculateLevelFromXp } from "@/lib/xp";

export async function adjustUserXpInTx(
  tx: Prisma.TransactionClient,
  xpDelta: number
) {
  if (xpDelta === 0) return;

  const profile = await tx.userProfile.findUnique({
    where: { id: "fauzan-primary" },
    select: { totalXp: true },
  });

  if (!profile) return;

  const nextTotalXp = Math.max(0, profile.totalXp + xpDelta);
  const nextLevel = calculateLevelFromXp(nextTotalXp);

  await tx.userProfile.update({
    where: { id: "fauzan-primary" },
    data: {
      totalXp: nextTotalXp,
      level: nextLevel,
    },
  });
}
