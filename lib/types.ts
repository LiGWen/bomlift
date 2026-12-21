export type ColumnRole =
  | "index"
  | "part"
  | "description"
  | "qty"
  | "unitPrice"
  | "total"
  | "manufacturer"
  | "package"
  | "reference"
  | "other";

export interface BomColumn {
  key: string;
  header: string;
  role: ColumnRole;
  type: "text" | "number" | "currency" | "qty";
  align: "left" | "right";
  currency?: string;
}

export interface BomRow {
  cells: string[];
  page: number;
  flags: string[];
}

export interface BomSummaryRow {
  cells: string[];
  page: number;
}

export interface BomCheck {
  id: string;
  status: "pass" | "warn" | "fail" | "info";
  label: string;
  detail: string;
}

export interface BomTable {
  id: string;
  index: number;
  title?: string;
  headerRows: string[][];
  columns: BomColumn[];
  rows: BomRow[];
  summaryRows: BomSummaryRow[];
  pages: number[];
  confidence: number;
  confidenceLabel: "high" | "medium" | "low";
  checks: BomCheck[];
  stats: {
    rowCount: number;
    columnCount: number;
    numericCells: number;
    filledRatio: number;
  };
  /** Raw text lines that produced this table; used by the optional LLM fallback. */
  rawLines?: string[];
}

export interface BomDocument {
  fileName: string;
  pageCount: number;
  status: "ok" | "partial" | "scanned" | "no_tables";
  scannedPages: number[];
  tables: BomTable[];
  itemCount: number;
  engine: "rules" | "rules+llm";
  durationMs: number;
  createdAt: string;
  warnings: string[];
}
