const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export type CsvCellValue = string | number | boolean | null | undefined;

/**
 * Escapes a single CSV cell per RFC 4180 and mitigates CSV formula injection
 * (Excel / Google Sheets) by prefixing dangerous leading characters with `'`.
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = String(value);

  // Neutralize formula injection even if preceded by spaces or control chars
  const trimmedStart = str.replace(/^[ \u00A0]+/, "");
  if (FORMULA_PREFIX_RE.test(str) || FORMULA_PREFIX_RE.test(trimmedStart)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }

  return str;
}

/**
 * Builds an RFC 4180 CSV string prefixed with UTF-8 BOM (\uFEFF) so Microsoft Excel
 * detects UTF-8 encoding and splits columns cleanly.
 */
export function buildCsvWithBom(
  headers: string[],
  rows: CsvCellValue[][]
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(",")
  );
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}
