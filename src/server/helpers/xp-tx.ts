import { Prisma } from "@prisma/client";
import { calculateLevelFromXp } from "@/lib/xp";

export interface XpAdjustmentResult {
  prevLevel: number;
  nextLevel: number;
  nextTotalXp: number;
  leveledUp: boolean;
}

export async function adjustUserXpInTx(
  tx: Prisma.TransactionClient,
  xpDelta: number
): Promise<XpAdjustmentResult | null> {
  if (xpDelta === 0) return null;

  const profile = await tx.userProfile.findUnique({
    where: { id: "fauzan-primary" },
    select: { totalXp: true, level: true },
  });

  if (!profile) return null;

  const prevLevel = profile.level;
  const nextTotalXp = Math.max(0, profile.totalXp + xpDelta);
  const nextLevel = calculateLevelFromXp(nextTotalXp);

  await tx.userProfile.update({
    where: { id: "fauzan-primary" },
    data: {
      totalXp: nextTotalXp,
      level: nextLevel,
    },
  });

  return {
    prevLevel,
    nextLevel,
    nextTotalXp,
    leveledUp: nextLevel > prevLevel,
  };
}
