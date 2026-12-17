"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  upsertTransactionSchema,
  type UpsertTransactionInput,
} from "@/lib/validations/finance.schema";
import {
  applyWalletDeltaInTx,
  resolveWalletIdsInTx,
} from "@/server/helpers/wallet-tx";
import type { ActionResponse } from "@/types/actions";

export async function createTransactionAction(
  input: UpsertTransactionInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertTransactionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali nominal dan kantong transaksi.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { type, amount, category, note, fromWalletType, toWalletType, occurredAt } =
      parsed.data;

    const created = await prisma.$transaction(async (tx) => {
      const { fromWalletId, toWalletId } = await resolveWalletIdsInTx(
        tx,
        type,
        fromWalletType,
        toWalletType
      );

      const record = await tx.financeTransaction.create({
        data: {
          type,
          amount,
          category,
          note: note?.trim() || null,
          fromWalletId,
          toWalletId,
          occurredAt: occurredAt ?? new Date(),
        },
        select: { id: true },
      });

      await applyWalletDeltaInTx(tx, type, amount, fromWalletId, toWalletId, 1);
      return record;
    });

    revalidatePath("/");
    revalidatePath("/keuangan");

    return {
      success: true,
      message: "Transaksi berhasil dicatat.",
      data: { id: created.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mencatat transaksi.";
    return { success: false, message };
  }
}

export async function updateTransactionAction(
  input: UpsertTransactionInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertTransactionSchema.safeParse(input);
    if (!parsed.success || !parsed.data.id) {
      return {
        success: false,
        message: "Data pembaruan transaksi tidak valid.",
        fieldErrors: parsed.success ? undefined : parsed.error.flatten().fieldErrors,
      };
    }

    const {
      id,
      type,
      amount,
      category,
      note,
      fromWalletType,
      toWalletType,
      occurredAt,
    } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.financeTransaction.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new Error("Transaksi tidak ditemukan.");
      }

      // 1. Strict symmetrical rollback of previous wallet impact
      await applyWalletDeltaInTx(
        tx,
        existing.type,
        existing.amount,
        existing.fromWalletId,
        existing.toWalletId,
        -1
      );

      // 2. Resolve new wallet IDs & update transaction row
      const { fromWalletId, toWalletId } = await resolveWalletIdsInTx(
        tx,
        type,
        fromWalletType,
        toWalletType
      );

      await tx.financeTransaction.update({
        where: { id },
        data: {
          type,
          amount,
          category,
          note: note?.trim() || null,
          fromWalletId,
          toWalletId,
          ...(occurredAt ? { occurredAt } : {}),
        },
      });

      // 3. Apply new wallet impact
      await applyWalletDeltaInTx(tx, type, amount, fromWalletId, toWalletId, 1);
    });

    revalidatePath("/");
    revalidatePath("/keuangan");

    return {
      success: true,
      message: "Transaksi berhasil diperbarui.",
      data: { id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui transaksi.";
    return { success: false, message };
  }
}

export async function deleteTransactionAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    if (!id || typeof id !== "string") {
      return { success: false, message: "ID transaksi tidak valid." };
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.financeTransaction.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new Error("Transaksi tidak ditemukan.");
      }

      // Strict symmetrical rollback before deleting
      await applyWalletDeltaInTx(
        tx,
        existing.type,
        existing.amount,
        existing.fromWalletId,
        existing.toWalletId,
        -1
      );

      await tx.financeTransaction.delete({
        where: { id },
      });
    });

    revalidatePath("/");
    revalidatePath("/keuangan");

    return {
      success: true,
      message: "Transaksi dihapus dan saldo kantong dikembalikan.",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus transaksi.";
    return { success: false, message };
  }
}
