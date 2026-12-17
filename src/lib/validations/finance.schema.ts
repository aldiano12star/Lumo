import { z } from "zod";

export const TRANSACTION_CATEGORIES = [
  "Makanan/Jajan",
  "Transport",
  "Sekolah",
  "Hiburan",
  "Uang Saku",
  "Tabungan",
  "Lainnya",
] as const;

export const upsertTransactionSchema = z
  .object({
    id: z.string().cuid().optional(),
    type: z.enum(["EXPENSE", "INCOME", "TRANSFER"]),
    amount: z
      .number()
      .int("Nominal harus bilangan bulat")
      .positive("Nominal harus lebih dari 0")
      .max(100_000_000, "Nominal maksimal Rp100.000.000"),
    category: z
      .string()
      .trim()
      .min(1, "Kategori wajib dipilih")
      .max(40, "Kategori maksimal 40 karakter"),
    note: z
      .string()
      .trim()
      .max(140, "Catatan maksimal 140 karakter")
      .optional()
      .nullable(),
    fromWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional().nullable(),
    toWalletType: z.enum(["CASH", "EWALLET", "SAVINGS"]).optional().nullable(),
    occurredAt: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "EXPENSE") {
      if (
        data.fromWalletType !== "CASH" &&
        data.fromWalletType !== "EWALLET"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fromWalletType"],
          message: "Pengeluaran harus berasal dari Dompet Tunai atau E-Wallet",
        });
      }
    }

    if (data.type === "INCOME") {
      if (data.toWalletType !== "CASH" && data.toWalletType !== "EWALLET") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["toWalletType"],
          message: "Pemasukan harus masuk ke Dompet Tunai atau E-Wallet",
        });
      }
    }

    if (data.type === "TRANSFER") {
      if (!data.fromWalletType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fromWalletType"],
          message: "Pilih kantong asal transfer",
        });
      }
      if (!data.toWalletType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["toWalletType"],
          message: "Pilih kantong tujuan transfer",
        });
      }
      if (
        data.fromWalletType &&
        data.toWalletType &&
        data.fromWalletType === data.toWalletType
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["toWalletType"],
          message: "Kantong tujuan harus berbeda dari kantong asal",
        });
      }
    }
  });

export type UpsertTransactionInput = z.infer<typeof upsertTransactionSchema>;
