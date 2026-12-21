import type { BomDocument, BomTable } from "./types";

export type ExportFormat = "csv" | "xlsx" | "json";

export interface EditableTablePayload {
  columns?: string[];
  rows?: string[][];
}

/* -------------------------------------------------------------------------- */
/*  CSV                                                                        */
/* -------------------------------------------------------------------------- */

function csvEscape(value: string): string {
  const v = value ?? "";
  if (/[",\r\n]/.test(v) || /^\s|\s$/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function tableToMatrix(doc: BomDocument, table: BomTable, index: number): string[][] {
  const headers = table.columns.map((c) => c.header);
  const multi = doc.tables.length > 1;
  const matrix: string[][] = [];
  if (multi) matrix.push(["Table", `T${index + 1}${table.title ? ` - ${table.title}` : ""}`]);
  matrix.push(multi ? ["", ...headers] : headers);
  for (const row of table.rows) matrix.push(multi ? [String(row.page), ...row.cells] : row.cells);
  return matrix;
}

export function toCsv(doc: BomDocument, opts: { bom?: boolean } = {}): string {
  const lines: string[] = [];
  doc.tables.forEach((t, i) => {
    if (i > 0) lines.push("");
    for (const row of tableToMatrix(doc, t, i)) {
      lines.push(row.map(csvEscape).join(","));
    }
  });
  const body = lines.join("\r\n") + "\r\n";
  // UTF-8 BOM so Excel opens non-ASCII part descriptions correctly.
  return (opts.bom === false ? "" : "\uFEFF") + body;
}

/* -------------------------------------------------------------------------- */
/*  XLSX                                                                       */
/* -------------------------------------------------------------------------- */

export async function toXlsx(doc: BomDocument): Promise<Buffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "BOMLift";
  wb.created = new Date();

  const headerFill: any = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2A3D" } };
  const altFill: any = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F8FA" } };

  const styleHeader = (row: any) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    row.fill = headerFill;
    row.alignment = { vertical: "middle" };
    row.height = 20;
  };

  doc.tables.forEach((t, ti) => {
    const sheetName = `Items${doc.tables.length > 1 ? ` T${ti + 1}` : ""}`.slice(0, 31);
    const ws = wb.addWorksheet(sheetName, { views: [{ state: "frozen", ySplit: 2 }] });

    // Title strip
    const titleRow = ws.addRow([t.title || doc.fileName]);
    titleRow.font = { bold: true, size: 12, color: { argb: "FF0F2A3D" } };
    ws.mergeCells(1, 1, 1, Math.max(1, t.columns.length));
    const headerRow = ws.addRow(t.columns.map((c) => c.header));
    styleHeader(headerRow);

    let n = 0;
    for (const r of t.rows) {
      const row = ws.addRow(
        r.cells.map((cell, ci) => {
          const col = t.columns[ci];
          if (col && (col.type === "number" || col.type === "qty" || col.type === "currency") && cell.trim() !== "") {
            const num = Number(cell.replace(/[$€£¥,\s]/g, ""));
            if (Number.isFinite(num) && !/^0\d/.test(cell.trim())) return num;
          }
          return cell;
        }),
      );
      if (n % 2 === 1) row.eachCell((c: any) => (c.fill = altFill));
      const flags: string[] = r.flags || [];
      if (flags.includes("mismatch") || flags.includes("no-part")) {
        row.eachCell((c: any) => {
          c.font = { color: { argb: "FFB42318" } };
        });
      }
      n++;
    }

    // Column widths from sampled content
    t.columns.forEach((col, ci) => {
      let width = Math.max(8, col.header.length + 2);
      for (const r of t.rows.slice(0, 200)) width = Math.max(width, Math.min(52, (r.cells[ci] || "").length + 2));
      ws.getColumn(ci + 1).width = width;
      if (col.align === "right") ws.getColumn(ci + 1).alignment = { horizontal: "right" };
    });
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: Math.max(1, t.columns.length) } };
  });

  // Summary sheet
  const summary = wb.addWorksheet("Summary");
  summary.getColumn(1).width = 26;
  summary.getColumn(2).width = 70;
  const add = (k: string, v: string) => {
    const row = summary.addRow([k, v]);
    row.getCell(1).font = { bold: true, color: { argb: "FF51636F" } };
  };
  const head = summary.addRow(["BOMLift extraction summary"]);
  head.font = { bold: true, size: 14, color: { argb: "FF0F2A3D" } };
  summary.addRow([]);
  add("Source file", doc.fileName);
  add("Extracted at", new Date(doc.createdAt).toLocaleString("en-GB"));
  add("Pages", String(doc.pageCount));
  add("Tables", String(doc.tables.length));
  add("Line items", String(doc.itemCount));
  add("Engine", doc.engine);
  for (const t of doc.tables) {
    summary.addRow([]);
    const title = summary.addRow([`Table ${t.index}${t.title ? ` — ${t.title}` : ""}`]);
    title.font = { bold: true, color: { argb: "FF0F2A3D" } };
    add("Pages", t.pages.join(", "));
    add("Confidence", `${Math.round(t.confidence * 100)}% (${t.confidenceLabel})`);
    add("Rows × columns", `${t.rows.length} × ${t.columns.length}`);
    for (const c of t.checks) add(`Check · ${c.id}`, `[${c.status}] ${c.label} — ${c.detail}`);
  }
  for (const w of doc.warnings) add("Warning", w);

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

export function toJson(doc: BomDocument): string {
  const clean = {
    ...doc,
    tables: doc.tables.map((t) => {
      const { rawLines, ...rest } = t;
      void rawLines;
      return rest;
    }),
  };
  return JSON.stringify(clean, null, 2);
}
