import { describe, expect, it } from "vitest";
import {
  parseIndonesianNominal,
  parseTelegramCommand,
} from "@/lib/telegram-commands";

describe("parseIndonesianNominal", () => {
  it("parses Indonesian currencies accurately", () => {
    expect(parseIndonesianNominal("12000")).toBe(12000);
    expect(parseIndonesianNominal("12.000")).toBe(12000);
    expect(parseIndonesianNominal("12,000")).toBe(12000);
    expect(parseIndonesianNominal("12k")).toBe(12000);
    expect(parseIndonesianNominal("12rb")).toBe(12000);
    expect(parseIndonesianNominal("12.5k")).toBe(12500);
    expect(parseIndonesianNominal("1,5jt")).toBe(1500000);
    expect(parseIndonesianNominal("1.5jt")).toBe(1500000);
    expect(parseIndonesianNominal("Rp15.500")).toBe(15500);
  });

  it("rejects invalid or non-positive amounts", () => {
    expect(parseIndonesianNominal("0")).toBeNull();
    expect(parseIndonesianNominal("-5000")).toBeNull();
    expect(parseIndonesianNominal("abc")).toBeNull();
    expect(parseIndonesianNominal("")).toBeNull();
    expect(parseIndonesianNominal("12.50")).toBeNull();
  });
});

describe("parseTelegramCommand", () => {
  const fixedNow = new Date("2027-01-02T03:00:00Z"); // 10:00 WIB

  it("parses core commands and @bot suffixes", () => {
    expect(parseTelegramCommand("/status", fixedNow)).toEqual({ type: "status" });
    expect(parseTelegramCommand("/status@LumoBot", fixedNow)).toEqual({
      type: "status",
    });
    expect(parseTelegramCommand("/start", fixedNow)).toEqual({ type: "help" });
    expect(parseTelegramCommand("/bantuan", fixedNow)).toEqual({ type: "help" });
    expect(parseTelegramCommand("/salat", fixedNow)).toEqual({
      type: "salat",
      delta: 1,
    });
    expect(parseTelegramCommand("/salat -1", fixedNow)).toEqual({
      type: "salat",
      delta: -1,
    });
    expect(parseTelegramCommand("/habit baca buku", fixedNow)).toEqual({
      type: "habit",
      keyword: "baca buku",
    });
    expect(parseTelegramCommand("/selesai kimia", fixedNow)).toEqual({
      type: "complete_task",
      keyword: "kimia",
    });
  });

  it("parses /jajan and /masuk with wallet detection", () => {
    const jajan = parseTelegramCommand("/jajan 12k es teh tunai", fixedNow);
    expect(jajan).toEqual({
      type: "expense",
      amount: 12000,
      note: "es teh",
      walletType: "CASH",
      category: "Makanan/Jajan",
    });

    const bakso = parseTelegramCommand("/jajan Rp15.500 bakso qris", fixedNow);
    expect(bakso).toEqual({
      type: "expense",
      amount: 15500,
      note: "bakso",
      walletType: "EWALLET",
      category: "Makanan/Jajan",
    });

    const income = parseTelegramCommand("/masuk 1.5jt beasiswa ewallet", fixedNow);
    expect(income).toEqual({
      type: "income",
      amount: 1500000,
      note: "beasiswa",
      walletType: "EWALLET",
      category: "Uang Saku",
    });
  });

  it("parses /tugas and /pr with Indonesian date keywords stripped", () => {
    const parsed = parseTelegramCommand("/tugas PR Mtk besok", fixedNow);
    expect(parsed.type).toBe("add_task");
    if (parsed.type === "add_task") {
      expect(parsed.title).toBe("PR Mtk");
      expect(parsed.dueLabel).toBe("Besok");
      expect(parsed.dueDate.toISOString()).toBe("2027-01-03T00:00:00.000Z"); // 07:00 WIB
    }

    const todayTask = parseTelegramCommand("/pr Kimia hal 52 hari ini", fixedNow);
    expect(todayTask.type).toBe("add_task");
    if (todayTask.type === "add_task") {
      expect(todayTask.title).toBe("Kimia hal 52");
      expect(todayTask.dueLabel).toBe("Hari ini");
    }
  });

  it("returns friendly error or unknown for malformed inputs", () => {
    expect(parseTelegramCommand("/jajan", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("/jajan abc kopi", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("/jajan 10k kopi tabungan", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("/salat 99", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("/habit", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("/selesai", fixedNow).type).toBe("error");
    expect(parseTelegramCommand("halo lumo", fixedNow).type).toBe("unknown");
  });
});
