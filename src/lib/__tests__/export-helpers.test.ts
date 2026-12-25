import { describe, expect, it } from "vitest";
import { buildCsvWithBom, escapeCsvCell } from "@/lib/export-helpers";

describe("escapeCsvCell", () => {
  it("neutralizes spreadsheet formula injection prefixes", () => {
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("-45")).toBe("'-45");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
  });

  it("quotes cells containing commas, quotes, or newlines per RFC 4180", () => {
    expect(escapeCsvCell('Es teh, "manis"')).toBe('"Es teh, ""manis"""');
    expect(escapeCsvCell("Baris 1\nBaris 2")).toBe('"Baris 1\nBaris 2"');
  });

  it("handles null, undefined, and numbers cleanly", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(15000)).toBe("15000");
  });
});

describe("buildCsvWithBom", () => {
  it("prepends UTF-8 BOM and joins rows with CRLF", () => {
    const csv = buildCsvWithBom(
      ["Tanggal", "Catatan", "Nominal"],
      [
        ["2026-12-25", "=jajan", 5000],
        ["2026-12-26", "Buku, pulpen", 12000],
      ]
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe(
      '\uFEFFTanggal,Catatan,Nominal\r\n2026-12-25,\'=jajan,5000\r\n2026-12-26,"Buku, pulpen",12000'
    );
  });
});
