import { Prisma, TransactionType, WalletType } from "@prisma/client";

export async function applyWalletDeltaInTx(
  tx: Prisma.TransactionClient,
  type: TransactionType,
  amount: number,
  fromWalletId: string | null,
  toWalletId: string | null,
  direction: 1 | -1
) {
  const signedAmount = amount * direction;

  if (type === "EXPENSE") {
    if (!fromWalletId) {
      throw new Error("Kantong asal untuk pengeluaran tidak ditemukan.");
    }
    await tx.wallet.update({
      where: { id: fromWalletId },
      data: { balance: { increment: -signedAmount } },
    });
    return;
  }

  if (type === "INCOME") {
    if (!toWalletId) {
      throw new Error("Kantong tujuan untuk pemasukan tidak ditemukan.");
    }
    await tx.wallet.update({
      where: { id: toWalletId },
      data: { balance: { increment: signedAmount } },
    });
    return;
  }

  if (type === "TRANSFER") {
    if (!fromWalletId || !toWalletId) {
      throw new Error("Kantong asal dan tujuan transfer wajib diisi.");
    }
    await tx.wallet.update({
      where: { id: fromWalletId },
      data: { balance: { increment: -signedAmount } },
    });
    await tx.wallet.update({
      where: { id: toWalletId },
      data: { balance: { increment: signedAmount } },
    });
  }
}

export async function resolveWalletIdsInTx(
  tx: Prisma.TransactionClient,
  type: TransactionType,
  fromWalletType?: WalletType | null,
  toWalletType?: WalletType | null
): Promise<{ fromWalletId: string | null; toWalletId: string | null }> {
  const wallets = await tx.wallet.findMany({
    select: { id: true, type: true },
  });
  const walletMap = new Map(wallets.map((w) => [w.type, w.id]));

  if (type === "EXPENSE") {
    const fromWalletId = fromWalletType
      ? (walletMap.get(fromWalletType) ?? null)
      : null;
    if (!fromWalletId) throw new Error("Kantong pengeluaran tidak valid.");
    return { fromWalletId, toWalletId: null };
  }

  if (type === "INCOME") {
    const toWalletId = toWalletType
      ? (walletMap.get(toWalletType) ?? null)
      : null;
    if (!toWalletId) throw new Error("Kantong pemasukan tidak valid.");
    return { fromWalletId: null, toWalletId };
  }

  const fromWalletId = fromWalletType
    ? (walletMap.get(fromWalletType) ?? null)
    : null;
  const toWalletId = toWalletType ? (walletMap.get(toWalletType) ?? null) : null;
  if (!fromWalletId || !toWalletId) {
    throw new Error("Kantong transfer tidak valid.");
  }
  return { fromWalletId, toWalletId };
}
