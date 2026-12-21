import type {
  BomCheck,
  BomColumn,
  BomDocument,
  BomRow,
  BomSummaryRow,
  BomTable,
  ColumnRole,
} from "./types";

/* -------------------------------------------------------------------------- */
/*  Internal geometry model                                                    */
/* -------------------------------------------------------------------------- */

interface Part {
  text: string;
  x0: number;
  x1: number;
  /** true when this token continues the previous one without a word gap */
  glueBefore: boolean;
}

interface Chunk {
  text: string;
  x0: number;
  x1: number;
  /** Original PDF tokens inside the chunk; used to split merged cells by column */
  parts: Part[];
}

interface Line {
  y: number;
  size: number;
  chunks: Chunk[];
}

interface PageModel {
  page: number;
  width: number;
  height: number;
  charCount: number;
  lines: Line[];
}

// Chunking stays conservative (a whole cell is usually one PDF token or one
// sentence run). When narrow columns do get merged into a single chunk, the
// constituent tokens are re-split later using the column anchors, so tight
// layouts still come out clean.
const Y_TOL_FACTOR = 0.45;
const MIN_GAP_TOL = 3.2;
const GAP_TOL_FACTOR = 0.95;
const ANCHOR_TOL = 5;
const ANCHOR_CLUSTER_TOL = 4.5;

const NUMERIC_RE = /^[-+]?\(?\s*[$€£¥]?\s*\d[\d.,\s]*\)?\s*(?:%|pcs?|ea|mm|kg|g)?$/i;
const CURRENCY_SYMBOLS: Record<string, string> = { "$": "USD", "€": "EUR", "£": "GBP", "¥": "CNY" };

/* -------------------------------------------------------------------------- */
/*  Text extraction (pdf.js text layer → positioned chunks → lines)            */
/* -------------------------------------------------------------------------- */

async function loadPages(data: Uint8Array): Promise<PageModel[]> {
  // The legacy build runs in plain Node without a DOM/worker, which is what we need
  // inside a Next.js route handler.
  const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    isEvalSupported: false,
    verbosity: 0,
  }).promise;

  const pages: PageModel[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const raw = (content.items as any[]).filter(
      (i) => typeof i.str === "string" && i.str.trim().length > 0 && i.transform,
    );

    const tokens = raw
      .map((i) => {
        const t = i.transform as number[];
        const size = Math.hypot(t[2], t[3]) || i.height || 9;
        const x0 = t[4];
        const x1 = t[4] + (i.width || (i.str.length * size) / 2.2);
        return { text: i.str.replace(/\s+/g, " ").trim(), x0, x1, y: t[5], size };
      })
      .filter((t) => t.text.length > 0 && Math.abs(t.size) > 0.5);

    pages.push({
      page: p,
      width: viewport.width,
      height: viewport.height,
      charCount: tokens.reduce((n, t) => n + t.text.length, 0),
      lines: buildLines(tokens),
    });
  }
  await doc.destroy();
  return pages;
}

function buildLines(
  tokens: { text: string; x0: number; x1: number; y: number; size: number }[],
): Line[] {
  if (tokens.length === 0) return [];
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x0 - b.x0);
  const rawLines: { y: number; size: number; items: typeof tokens }[] = [];

  for (const t of sorted) {
    const cur = rawLines[rawLines.length - 1];
    const tol = Math.max(1.6, (cur?.size ?? t.size) * Y_TOL_FACTOR);
    if (cur && Math.abs(cur.y - t.y) <= tol) {
      cur.items.push(t);
      cur.size = Math.max(cur.size, t.size);
      cur.y = (cur.y * (cur.items.length - 1) + t.y) / cur.items.length;
    } else {
      rawLines.push({ y: t.y, size: t.size, items: [t] });
    }
  }

  return rawLines.map((rl) => {
    const items = [...rl.items].sort((a, b) => a.x0 - b.x0);
    const sizes = items.map((i) => i.size).sort((a, b) => a - b);
    const size = sizes[Math.floor(sizes.length / 2)] || rl.size;
    const gapTol = Math.max(MIN_GAP_TOL, size * GAP_TOL_FACTOR);
    const chunks: Chunk[] = [];
    for (const it of items) {
      const last = chunks[chunks.length - 1];
      if (last && it.x0 - last.x1 <= gapTol && it.x0 >= last.x0 - 1) {
        const needsSpace = it.x0 - last.x1 > size * 0.18;
        last.text = needsSpace ? `${last.text} ${it.text}` : `${last.text}${it.text}`;
        last.x1 = Math.max(last.x1, it.x1);
        last.parts.push({ text: it.text, x0: it.x0, x1: it.x1, glueBefore: !needsSpace });
      } else {
        const part: Part = { text: it.text, x0: it.x0, x1: it.x1, glueBefore: false };
        chunks.push({ text: it.text, x0: it.x0, x1: it.x1, parts: [part] });
      }
    }
    return { y: rl.y, size, chunks };
  });
}

/* -------------------------------------------------------------------------- */
/*  Column anchors                                                             */
/* -------------------------------------------------------------------------- */

function clusterStarts(
  points: { x: number; line: number }[],
  tol: number,
  minSupport: number,
): number[] {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const clusters: { sum: number; n: number; lines: Set<number> }[] = [];
  for (const pt of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && pt.x - last.sum / last.n <= tol) {
      last.sum += pt.x;
      last.n += 1;
      last.lines.add(pt.line);
    } else {
      clusters.push({ sum: pt.x, n: 1, lines: new Set([pt.line]) });
    }
  }
  return clusters
    .filter((c) => c.lines.size >= minSupport)
    .map((c) => c.sum / c.n)
    .sort((a, b) => a - b);
}

function pageAnchors(lines: Line[]): number[] {
  const pts: { x: number; line: number }[] = [];
  lines.forEach((ln, li) => {
    if (ln.chunks.length >= 2) ln.chunks.forEach((c) => pts.push({ x: c.x0, line: li }));
  });
  return clusterStarts(pts, ANCHOR_CLUSTER_TOL, 2);
}

const SUMMARY_LINE_RE = /^(total|subtotal|sub-total|grand\s*total|sum|tax|vat|freight|shipping|合计|小计|总计|税额|运费)\b/i;

function firstChunkText(ln: Line): string {
  return ln.chunks.find((c) => c.text.trim())?.text.trim() ?? "";
}

function isRowish(ln: Line, anchors: number[]): boolean {
  if (ln.chunks.length < 2) return false;
  // A totals line ("Total EUR   19,04") rarely lines up with the column grid
  // but still belongs to the table.
  if (ln.chunks.length <= 3 && SUMMARY_LINE_RE.test(firstChunkText(ln))) return true;
  if (ln.chunks.length >= 3) return true;
  const matched = ln.chunks.filter((c) => anchors.some((a) => Math.abs(a - c.x0) <= ANCHOR_TOL));
  return matched.length >= 2;
}

/* -------------------------------------------------------------------------- */
/*  Table block detection                                                      */
/* -------------------------------------------------------------------------- */

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function findBlocks(page: PageModel): { lines: Line[]; caption?: string }[] {
  const { lines } = page;
  if (lines.length === 0) return [];
  const anchors = pageAnchors(lines);
  const rowish = lines.map((l) => isRowish(l, anchors));

  const diffs: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (rowish[i] && rowish[i - 1]) {
      const dy = lines[i - 1].y - lines[i].y;
      if (dy > 0) diffs.push(dy);
    }
  }
  const medGap = median(diffs) || 14;
  const gapBreak = Math.max(12, medGap * 1.85);
  const gapAttach = Math.max(9, medGap * 1.35);

  const blocks: Line[][] = [];
  let cur: Line[] = [];

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (rowish[i]) {
      if (cur.length) {
        const prev = cur[cur.length - 1];
        const prevRowish = isRowish(prev, anchors);
        const dy = prev.y - ln.y;
        const summaryLine = ln.chunks.length <= 3 && SUMMARY_LINE_RE.test(firstChunkText(ln));
        // Totals often sit a little below the last row; keep them attached.
        if (dy > 0 && !summaryLine && (dy > gapBreak || (!prevRowish && dy > gapAttach))) {
          blocks.push(cur);
          cur = [];
        }
      }
      cur.push(ln);
    } else if (cur.length) {
      const prev = cur[cur.length - 1];
      const dy = prev.y - ln.y;
      const alignedSingle =
        ln.chunks.length === 1 &&
        anchors.some((a) => Math.abs(a - ln.chunks[0].x0) <= ANCHOR_TOL + 1);
      const prevRowish = isRowish(prev, anchors);
      if (dy > 0 && dy <= gapAttach && (alignedSingle || !prevRowish)) {
        cur.push(ln);
      } else {
        blocks.push(cur);
        cur = [];
      }
    }
  }
  if (cur.length) blocks.push(cur);

  // Trim non-rowish lines at both ends, look one line above for a caption.
  const out: { lines: Line[]; caption?: string }[] = [];
  for (const block of blocks) {
    const r = block.map((l) => isRowish(l, anchors));
    let start = 0;
    let end = block.length - 1;
    while (start <= end && !r[start]) start++;
    while (end >= start && !r[end]) end--;
    if (start > end) continue;
    const core = block.slice(start, end + 1);
    const coreRowish = core.filter((l) => isRowish(l, anchors)).length;
    if (coreRowish < 2) continue;

    let caption: string | undefined;
    const leading = block.slice(0, start);
    if (leading.length) caption = leading[leading.length - 1].chunks.map((c) => c.text).join(" ");
    if (!caption) {
      const idx = lines.indexOf(block[0]);
      const before = idx > 0 ? lines[idx - 1] : undefined;
      if (before && before.chunks.length === 1 && before.y - block[0].y <= gapAttach * 1.6) {
        const t = before.chunks[0].text.trim();
        const looksLikeCaption =
          t.length <= 90 && !/[.!?]$/.test(t) && before.chunks[0].x0 < page.width * 0.35;
        if (looksLikeCaption) caption = t;
      }
    }
    out.push({ lines: core, caption });
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Value helpers                                                              */
/* -------------------------------------------------------------------------- */

function numericRatio(ln: Line): number {
  const num = ln.chunks.filter((c) => NUMERIC_RE.test(c.text.trim())).length;
  return num / Math.max(1, ln.chunks.length);
}

function avgChunkLength(ln: Line): number {
  const total = ln.chunks.reduce((n, c) => n + c.text.length, 0);
  return total / Math.max(1, ln.chunks.length);
}

export function toNumber(raw: string): number | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$€£¥\s]/g, "");
  // European style "1.234,56" → 1234.56, or plain decimal comma "0,85" → 0.85
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d+,\d{1,3}$/.test(s)) s = s.replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

function isNumericCell(s: string): boolean {
  return toNumber(s) !== null && /\d/.test(s);
}

function detectCurrency(header: string): string | undefined {
  if (/US\$|\bUSD\b/i.test(header)) return "USD";
  if (/€|\bEUR\b/i.test(header)) return "EUR";
  if (/£|\bGBP\b/i.test(header)) return "GBP";
  if (/¥|\bCNY\b|\bRMB\b/i.test(header)) return "CNY";
  for (const sym of Object.keys(CURRENCY_SYMBOLS)) if (header.includes(sym)) return CURRENCY_SYMBOLS[sym];
  return undefined;
}

const ROLE_RULES: [ColumnRole, RegExp][] = [
  ["index", /^(#|no\.?|pos\.?|position|item\s*no\.?|idx|序号|行号|项次)$/i],
  ["part", /(part\s*(no\.?|number|#)|p\/?n\b|mfr\.?\s*part|mpn|sku|item\s*(code|no\.?)|catalog|料号|物料编码|型号|part\s*name)/i],
  ["manufacturer", /(mfr|manufacturer|brand|vendor|maker|品牌|厂商|制造商)/i],
  ["description", /(description|desc\.?|item\s*description|specification|particulars|name\s*of\s*item|名称|描述|品名|规格)/i],
  ["package", /(package|footprint|case|housing|封装)/i],
  ["qty", /(qty|quantity|q\'?ty|pcs|数量)/i],
  ["unitPrice", /(unit\s*(price|cost|rate)|unit\s*[\($€£¥]|unit\s+(usd|eur|gbp|cny|rmb)\b|price\s*(per|\/|\(|[a-z]{3}\b)|price\b|rate\b|单价|u\/p)/i],
  ["total", /(total|ext\.?|extended|amount|subtotal|amount\s*\(?[a-z]{3}\)?|金额|合价|小计)/i],
  ["reference", /(ref\.?|reference|designator|位号)/i],
];

function detectRole(header: string, isNumeric: boolean): ColumnRole {
  const h = header.trim();
  if (!h) return isNumeric ? "other" : "description";
  // "Unit (USD)" is a price; "Total (USD)" is an amount – check specific roles first.
  const order: ColumnRole[] = [
    "index",
    "part",
    "manufacturer",
    "package",
    "qty",
    "total",
    "unitPrice",
    "description",
    "reference",
  ];
  for (const role of order) {
    const rule = ROLE_RULES.find(([r]) => r === role);
    if (rule && rule[1].test(h)) return role;
  }
  return isNumeric ? "other" : "description";
}

/* -------------------------------------------------------------------------- */
/*  Grid building                                                              */
/* -------------------------------------------------------------------------- */

interface RightAnchor {
  x: number;
  col: number;
}

function zoneOf(x: number, anchors: number[]): number {
  let col = 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (x >= (anchors[i] + anchors[i + 1]) / 2) col = i + 1;
  }
  return col;
}

function assignColumn(
  chunk: { x0: number; x1: number },
  anchors: number[],
  rightAnchors: RightAnchor[] = [],
): { col: number; exact: boolean } {
  let best = -1;
  let bestDist = 6.5;
  for (let i = 0; i < anchors.length; i++) {
    const d = Math.abs(chunk.x0 - anchors[i]);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  if (best >= 0) return { col: best, exact: true };
  // Right-aligned numeric columns: match on the right edge instead.
  for (const ra of rightAnchors) {
    if (Math.abs(chunk.x1 - ra.x) <= 5) return { col: ra.col, exact: true };
  }
  const center = (chunk.x0 + chunk.x1) / 2;
  return { col: zoneOf(center, anchors), exact: false };
}

/**
 * Invoice-style tables right-align every number, so their left edges wander
 * inside the column. Clusters of identical right edges reveal those columns.
 */
function buildRightAnchors(dataLines: Line[], leftAnchors: number[]): RightAnchor[] {
  const points: { x: number; line: number; x0: number }[] = [];
  dataLines.forEach((ln, li) =>
    ln.chunks.forEach((c) => {
      for (const pt of c.parts) points.push({ x: pt.x1, line: li, x0: pt.x0 });
    }),
  );
  points.sort((a, b) => a.x - b.x);
  const clusters: { sum: number; n: number; sumX0: number; lines: Set<number> }[] = [];
  for (const p of points) {
    const last = clusters[clusters.length - 1];
    if (last && p.x - last.sum / last.n <= 5) {
      last.sum += p.x;
      last.sumX0 += p.x0;
      last.n += 1;
      last.lines.add(p.line);
    } else {
      clusters.push({ sum: p.x, sumX0: p.x0, n: 1, lines: new Set([p.line]) });
    }
  }
  const minSupport = Math.max(2, Math.ceil(dataLines.length * 0.4));
  const out: RightAnchor[] = [];
  for (const c of clusters) {
    if (c.lines.size < minSupport) continue;
    const right = c.sum / c.n;
    const avgX0 = c.sumX0 / c.n;
    const col = zoneOf((avgX0 + right) / 2, leftAnchors);
    // A right-anchor only makes sense if it sits inside its own column and the
    // cluster is clearly narrower than a left-aligned text run.
    if (right > leftAnchors[col] + 4 && right - avgX0 < 90) {
      const existing = out.findIndex((o) => o.col === col);
      if (existing >= 0) out.splice(existing, 1);
      out.push({ x: right, col });
    }
  }
  return out;
}

function mergeAnchors(xs: number[], tol: number): number[] {
  const result: number[] = [];
  for (const a of [...xs].sort((x, y) => x - y)) {
    const last = result[result.length - 1];
    if (last !== undefined && a - last <= tol) {
      result[result.length - 1] = (last + a) / 2;
    } else {
      result.push(a);
    }
  }
  return result;
}

/**
 * Some PDF generators (pdf.js included) hand back one string holding several
 * tightly-packed cells, e.g. "MSOP-10 2". We never split a normal cell: an item
 * is only cut when a column anchor falls strictly inside its box *and* one of
 * its internal word boundaries lines up with that anchor under linear
 * interpolation. That keeps long descriptions intact while rescuing cells that
 * were swallowed into a neighbour.
 */
function splitPartAtAnchors(part: Part, anchors: number[]): { text: string; x0: number; x1: number }[] {
  const raw = part.text;
  const total = raw.length;
  const span = part.x1 - part.x0;
  const words: { text: string; start: number }[] = [];
  let cursor = 0;
  for (const w of raw.split(/\s+/).filter(Boolean)) {
    const start = raw.indexOf(w, cursor);
    words.push({ text: w, start });
    cursor = start + w.length;
  }
  // Rough proportional-width weights so "DO-214AA 6" interpolates close to the
  // real glyph positions instead of assuming a monospace font.
  const weight = (ch: string): number => {
    if (ch === " ") return 0.28;
    if (/[ijltfr1.,:;'|!\-\[\]()]/.test(ch)) return 0.3;
    if (/[MWmw@]/.test(ch)) return 0.78;
    if (/[A-Z0-9$%&]/.test(ch)) return 0.62;
    return 0.52;
  };
  const prefix: number[] = [0];
  for (const ch of raw) prefix.push(prefix[prefix.length - 1] + weight(ch));
  const totalWeight = prefix[total] || 1;
  const estX = (charIdx: number) => part.x0 + (span * prefix[charIdx]) / totalWeight;

  // Case A: the generator glued two cells into one token with no space at all
  // ("DO-214AA6" = "DO-214AA" | "6"). Only cut when the suffix looks like a
  // numeric cell and the estimated boundary lands on a column anchor.
  if (!raw.includes(" ")) {
    for (const a of anchors) {
      if (a <= part.x0 + 2 || a >= part.x1 - 1) continue;
      const target = (a - part.x0) / span;
      let bestIdx = -1;
      let bestErr = Infinity;
      for (let i = 1; i < total; i++) {
        if (!/[0-9$€£¥]/.test(raw[i])) continue;
        const err = Math.abs(prefix[i] / totalWeight - target);
        if (err < bestErr) {
          bestErr = err;
          bestIdx = i;
        }
      }
      if (bestIdx > 0 && bestErr <= 0.04) {
        return [
          { text: raw.slice(0, bestIdx), x0: part.x0, x1: a },
          { text: raw.slice(bestIdx), x0: a, x1: part.x1 },
        ];
      }
    }
    return [{ text: raw, x0: part.x0, x1: part.x1 }];
  }

  const cuts: { wordIndex: number; anchor: number }[] = [];
  for (const a of anchors) {
    if (a <= part.x0 + 3 || a >= part.x1 - 0.5) continue;
    let best = -1;
    let bestDist = Infinity;
    words.forEach((w, i) => {
      if (i === 0) return;
      const d = Math.abs(estX(w.start) - a);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    // Require a close fit so accidental cuts inside prose columns are rare.
    if (best > 0 && bestDist <= Math.max(2.4, span * 0.06) && words[best].text.length <= 14) {
      cuts.push({ wordIndex: best, anchor: a });
    }
  }
  if (cuts.length === 0) return [{ text: raw, x0: part.x0, x1: part.x1 }];
  cuts.sort((x, y) => x.wordIndex - y.wordIndex);
  const segments: { text: string; x0: number; x1: number }[] = [];
  let from = 0;
  let segX0 = part.x0;
  for (const cut of cuts) {
    if (cut.wordIndex <= from) continue;
    segments.push({
      text: words.slice(from, cut.wordIndex).map((w) => w.text).join(" "),
      x0: segX0,
      x1: cut.anchor,
    });
    from = cut.wordIndex;
    segX0 = cut.anchor;
  }
  segments.push({
    text: words.slice(from).map((w) => w.text).join(" "),
    x0: segX0,
    x1: part.x1,
  });
  return segments.filter((s) => s.text);
}

function lineToRow(
  ln: Line,
  anchors: number[],
  rightAnchors: RightAnchor[] = [],
  allowSplit = true,
): { cells: string[]; exactHits: number; chunks: number } {
  const cells = new Array<string>(anchors.length).fill("");
  let exactHits = 0;
  let parts = 0;
  for (const c of ln.chunks) {
    for (const pt of c.parts) {
      const segments = allowSplit ? splitPartAtAnchors(pt, anchors) : [{ text: pt.text, x0: pt.x0, x1: pt.x1 }];
      segments.forEach((seg, si) => {
        parts++;
        const { col, exact } = assignColumn(seg, anchors, rightAnchors);
        if (exact) exactHits++;
        if (cells[col] === "") cells[col] = seg.text;
        else cells[col] += (si === 0 && pt.glueBefore ? "" : " ") + seg.text;
      });
    }
  }
  return { cells, exactHits, chunks: parts };
}

const SUMMARY_RE = /^(total|subtotal|sub-total|grand\s*total|sum|tax|vat|freight|shipping|合计|小计|总计|税额|运费)\b/i;

function looksLikeHeaderRow(ln: Line): boolean {
  if (ln.chunks.length < 2) return false;
  if (numericRatio(ln) >= 0.34) return false;
  if (avgChunkLength(ln) > 42) return false;
  const alpha = ln.chunks.filter((c) => /[a-z\u4e00-\u9fff]/i.test(c.text)).length;
  return alpha >= Math.ceil(ln.chunks.length * 0.5);
}

function uniqueHeaderNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n, i) => {
    let name = n.trim() || `Column ${i + 1}`;
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    if (count > 0) name = `${name} (${count + 1})`;
    return name;
  });
}

function buildTable(
  tableLines: Line[],
  caption: string | undefined,
  pageNo: number,
  index: number,
): BomTable | null {
  const isHeader = tableLines.map(looksLikeHeaderRow);
  const headerRowsRaw: Line[] = [];
  let i = 0;
  while (i < tableLines.length && i < 2 && isHeader[i] && tableLines.length - i > 1) {
    headerRowsRaw.push(tableLines[i]);
    i++;
  }
  const dataLines = tableLines.slice(i);
  if (dataLines.length === 0) return null;

  const headerLast = headerRowsRaw[headerRowsRaw.length - 1];
  // Columns are defined by the header labels. Augmenting them with data-row
  // clusters backfires on right-aligned numbers (whose left edges wander) and
  // invents phantom columns. Only when there is no header do we infer columns
  // from the data itself.
  const headerAnchorPts: { x: number; line: number }[] = [];
  headerRowsRaw.forEach((ln, li) => ln.chunks.forEach((c) => headerAnchorPts.push({ x: c.x0, line: li })));
  const headerAnchors = mergeAnchors(headerAnchorPts.map((p) => p.x), 6.5);

  const dataPts: { x: number; line: number }[] = [];
  dataLines.forEach((ln, li) => ln.chunks.forEach((c) => dataPts.push({ x: c.x0, line: li })));
  const dataAnchors = clusterStarts(dataPts, ANCHOR_CLUSTER_TOL, Math.max(2, Math.ceil(dataLines.length * 0.3)));
  const anchors = headerAnchors.length >= 2 ? headerAnchors : dataAnchors;

  if (anchors.length < 2) return null;
  const rightAnchors = buildRightAnchors(dataLines, anchors);

  // --- columns from header -------------------------------------------------
  let headerNames: string[] = [];
  if (headerLast) {
    const { cells } = lineToRow(headerLast, anchors, [], false);
    headerNames = cells;
  }
  if (headerRowsRaw.length > 1) {
    const first = lineToRow(headerRowsRaw[0], anchors, [], false).cells;
    headerNames = headerNames.map((n, idx) => {
      const top = (first[idx] || "").trim();
      const bottom = (n || "").trim();
      if (top && bottom && top !== bottom && !bottom.includes(top)) return `${top} ${bottom}`;
      return bottom || top;
    });
  }
  const columns: BomColumn[] = uniqueHeaderNames(headerNames).map((header, idx) => ({
    key: `c${idx}`,
    header,
    role: "other",
    type: "text",
    align: "left",
  }));

  // --- rows ----------------------------------------------------------------
  const rawRows: { cells: string[]; exactHits: number; chunks: number; page: number }[] = [];
  let exactTotal = 0;
  let chunkTotal = 0;
  for (const ln of dataLines) {
    const r = lineToRow(ln, anchors, rightAnchors);
    if (r.cells.every((c) => !c.trim())) continue;
    exactTotal += r.exactHits;
    chunkTotal += r.chunks;
    rawRows.push({ ...r, page: pageNo });
  }
  if (rawRows.length === 0) return null;

  const headerSignature = (cells: string[]) =>
    cells.map((c) => c.toLowerCase().replace(/\s+/g, " ").trim()).join("|");
  const sig = headerLast ? headerSignature(columns.map((c) => c.header)) : "";
  const headerCellsNorm = headerLast
    ? lineToRow(headerLast, anchors, [], false).cells.map((c) => c.toLowerCase().replace(/\s+/g, " ").trim())
    : [];
  void sig;

  // --- classify rows: repeated header / summary / data ----------------------
  const summaryRows: BomSummaryRow[] = [];
  let repeatedHeadersRemoved = 0;
  const dataRows: BomRow[] = [];

  for (const r of rawRows) {
    const normCells = r.cells.map((c) => c.toLowerCase().replace(/\s+/g, " ").trim());
    if (headerCellsNorm.length && headerCellsNorm.some((c) => c) &&
        normCells.every((c, idx) => c === (headerCellsNorm[idx] || ""))) {
      repeatedHeadersRemoved++;
      continue;
    }
    const firstNonEmpty = r.cells.find((c) => c.trim()) ?? "";
    const nonEmpty = r.cells.filter((c) => c.trim());
    const lastCellsNumeric =
      nonEmpty.length > 0 && nonEmpty.slice(1).every(isNumericCell);
    if (SUMMARY_RE.test(firstNonEmpty.trim())) {
      summaryRows.push({ cells: r.cells, page: r.page });
      continue;
    }
    if (nonEmpty.length === 2 && lastCellsNumeric && dataRows.length > 0) {
      // e.g. "Total 13.91" typed in the last two columns
      const firstIdx = r.cells.findIndex((c) => c.trim());
      if (firstIdx >= 1) {
        summaryRows.push({ cells: r.cells, page: r.page });
        continue;
      }
    }
    dataRows.push({ cells: r.cells, page: r.page, flags: [] });
  }

  // --- column typing & roles -----------------------------------------------
  for (let ci = 0; ci < columns.length; ci++) {
    const values = dataRows.map((r) => r.cells[ci]).filter((c) => c.trim());
    const numeric = values.filter(isNumericCell).length;
    const isNum = values.length > 0 && numeric / values.length >= 0.6;
    columns[ci].type = isNum ? "number" : "text";
    columns[ci].role = detectRole(columns[ci].header, isNum);
    if (columns[ci].role === "qty") columns[ci].type = "qty";
    if (columns[ci].role === "unitPrice" || columns[ci].role === "total") columns[ci].type = "currency";

    // Right-align numeric columns in exports; text columns stay left-aligned.
    if (isNum) {
      columns[ci].align = "right";
      const cur = detectCurrency(columns[ci].header);
      if (cur) columns[ci].currency = cur;
      // Currency living in the cells rather than the header (e.g. "1.85" under "Price")
      if (!columns[ci].currency && columns[ci].type === "currency") {
        const sample = values.find((v) => /[$€£¥]/.test(v));
        if (sample) columns[ci].currency = CURRENCY_SYMBOLS[sample.match(/[$€£¥]/)![0]];
      }
    }
  }

  // --- continuation rows: single text cell appended to previous row --------
  const merged: BomRow[] = [];
  let continuations = 0;
  for (const row of dataRows) {
    const nonEmptyIdx = row.cells.map((c, idx) => (c.trim() ? idx : -1)).filter((x) => x >= 0);
    const prev = merged[merged.length - 1];
    const colType = nonEmptyIdx.length === 1 ? columns[nonEmptyIdx[0]].type : null;
    const colRole = nonEmptyIdx.length === 1 ? columns[nonEmptyIdx[0]].role : null;
    const isContinuation =
      prev &&
      nonEmptyIdx.length === 1 &&
      colType === "text" &&
      colRole !== "part" &&
      colRole !== "index" &&
      colRole !== "reference" &&
      prev.page === row.page;
    if (isContinuation) {
      prev.cells[nonEmptyIdx[0]] = `${prev.cells[nonEmptyIdx[0]]} ${row.cells[nonEmptyIdx[0]]}`.trim();
      prev.flags.push("merged");
      continuations++;
    } else {
      merged.push(row);
    }
  }

  // --- numeric checks ------------------------------------------------------
  const colIdx = (role: ColumnRole) => columns.findIndex((c) => c.role === role);
  const iQty = colIdx("qty");
  const iUnit = colIdx("unitPrice");
  const iTotal = colIdx("total");
  const iPart = colIdx("part");
  const iDesc = colIdx("description");
  const checks: BomCheck[] = [];

  if (headerLast) {
    checks.push({
      id: "header",
      status: "pass",
      label: "Header row detected",
      detail: columns.map((c) => c.header).join(" · "),
    });
  } else {
    checks.push({
      id: "header",
      status: "warn",
      label: "No header row found",
      detail: "Columns were inferred from alignment. Rename them in the table before exporting.",
    });
  }

  if (iQty >= 0 && iUnit >= 0 && iTotal >= 0) {
    let ok = 0;
    let bad = 0;
    const badRows: string[] = [];
    merged.forEach((row, ri) => {
      const q = toNumber(row.cells[iQty]);
      const u = toNumber(row.cells[iUnit]);
      const t = toNumber(row.cells[iTotal]);
      if (q === null || u === null || t === null) return;
      const expected = q * u;
      const tol = Math.max(0.02, Math.abs(t) * 0.01);
      if (Math.abs(expected - t) <= tol) ok++;
      else {
        bad++;
        badRows.push(`row ${ri + 1}: ${q} × ${u} = ${expected.toFixed(2)} vs ${t}`);
      }
    });
    if (ok + bad > 0) {
      if (bad === 0) {
        checks.push({
          id: "line-math",
          status: "pass",
          label: "Qty × unit price = line total",
          detail: `Verified on ${ok} line${ok === 1 ? "" : "s"}.`,
        });
      } else {
        checks.push({
          id: "line-math",
          status: "warn",
          label: `${bad} line total${bad === 1 ? "" : "s"} do not match qty × unit price`,
          detail: badRows.slice(0, 4).join("; "),
        });
        merged.forEach((row) => {
          const q = toNumber(row.cells[iQty]);
          const u = toNumber(row.cells[iUnit]);
          const t = toNumber(row.cells[iTotal]);
          if (q === null || u === null || t === null) return;
          const tol = Math.max(0.02, Math.abs(t) * 0.01);
          if (Math.abs(q * u - t) > tol) row.flags.push("mismatch");
        });
      }
    }
  }

  if (summaryRows.length > 0) {
    const targetCol = iTotal >= 0 ? iTotal : columns.length - 1;
    const pagesToCheck = [...new Set(summaryRows.map((s) => s.page))];
    const parts: string[] = [];
    let mismatches = 0;
    let verified = 0;
    for (const pg of pagesToCheck) {
      const printedRow = summaryRows.find((s) => s.page === pg && toNumber(s.cells[targetCol]) !== null);
      if (!printedRow) continue;
      const printed = toNumber(printedRow.cells[targetCol])!;
      const pageRows = merged.filter((r) => r.page === pg);
      let sum = 0;
      for (const r of pageRows) {
        if (iTotal >= 0) sum += toNumber(r.cells[iTotal]) ?? 0;
        else {
          const q = iQty >= 0 ? toNumber(r.cells[iQty]) : null;
          const u = iUnit >= 0 ? toNumber(r.cells[iUnit]) : null;
          if (q !== null && u !== null) sum += q * u;
        }
      }
      const diff = Math.abs(sum - printed);
      const tol = Math.max(0.03, Math.abs(printed) * 0.005);
      if (diff <= tol) {
        verified++;
        parts.push(`Page ${pg}: ${sum.toFixed(2)} ✓`);
      } else {
        mismatches++;
        parts.push(`Page ${pg}: lines sum to ${sum.toFixed(2)} vs printed ${printed.toFixed(2)}`);
      }
    }
    if (verified + mismatches > 0) {
      checks.push({
        id: "printed-total",
        status: mismatches === 0 ? "pass" : "warn",
        label:
          mismatches === 0
            ? "Printed totals match the sum of line items"
            : "Printed total differs from the sum of line items",
        detail: parts.join("; "),
      });
    }
  }

  if (iPart >= 0) {
    const parts = merged.map((r) => r.cells[iPart].trim()).filter((p) => p);
    const missing = merged.length - parts.length;
    if (missing > 0) {
      checks.push({
        id: "missing-part",
        status: "warn",
        label: `${missing} row${missing === 1 ? "" : "s"} without a part number`,
        detail: "Rows with an empty part-number cell are kept but flagged.",
      });
      merged.forEach((r) => {
        if (!r.cells[iPart].trim()) r.flags.push("no-part");
      });
    }
    const seen = new Map<string, number>();
    parts.forEach((p) => seen.set(p.toLowerCase(), (seen.get(p.toLowerCase()) ?? 0) + 1));
    const dups = [...seen.entries()].filter(([, n]) => n > 1).map(([p, n]) => `${p} ×${n}`);
    if (dups.length > 0) {
      checks.push({
        id: "duplicate-part",
        status: "info",
        label: `${dups.length} part number${dups.length === 1 ? "" : "s"} appear more than once`,
        detail: dups.slice(0, 5).join(", "),
      });
    }
  }

  // --- confidence ----------------------------------------------------------
  const dataCount = merged.length;
  const multiCellRows = merged.filter((r) => r.cells.filter((c) => c.trim()).length >= 2).length;
  const structure = dataCount ? multiCellRows / dataCount : 0;
  const alignment = chunkTotal ? exactTotal / chunkTotal : 0;
  const cleanliness = dataCount ? 1 - Math.min(1, merged.filter((r) => r.flags.includes("merged") && r.cells.filter((c) => c.trim()).length === 1).length / dataCount) : 0;
  let score =
    (headerLast ? 0.3 : 0.05) + 0.3 * structure + 0.2 * alignment + 0.2 * cleanliness;
  if (repeatedHeadersRemoved > 0 || summaryRows.length > 0) score += 0.05;
  score = Math.max(0, Math.min(1, score));

  const filled = merged.flatMap((r) => r.cells);
  const filledRatio = filled.length ? filled.filter((c) => c.trim()).length / filled.length : 0;
  const numericCells = filled.filter(isNumericCell).length;

  const table: BomTable = {
    id: `t${index}`,
    index,
    title: caption,
    headerRows: headerRowsRaw.map((ln) => lineToRow(ln, anchors, [], false).cells),
    columns,
    rows: merged,
    summaryRows,
    pages: [pageNo],
    confidence: Number(score.toFixed(2)),
    confidenceLabel: score >= 0.8 ? "high" : score >= 0.55 ? "medium" : "low",
    checks,
    stats: {
      rowCount: merged.length,
      columnCount: columns.length,
      numericCells,
      filledRatio: Number(filledRatio.toFixed(2)),
    },
    rawLines: tableLines.map((l) => l.chunks.map((c) => c.text).join("    ")),
  };
  void iDesc;
  return table;
}

/* -------------------------------------------------------------------------- */
/*  Document assembly: page stitching                                          */
/* -------------------------------------------------------------------------- */

function headerSignatureOf(t: BomTable): string {
  return t.columns.map((c) => c.header.toLowerCase().replace(/\s+/g, " ").trim()).join("|");
}

function stitchTables(tables: BomTable[]): BomTable[] {
  const out: BomTable[] = [];
  for (const t of tables) {
    const prev = out[out.length - 1];
    if (prev) {
      const prevLastPage = prev.pages[prev.pages.length - 1];
      const sameHeader = headerSignatureOf(prev) === headerSignatureOf(t) && headerSignatureOf(t).length > 0;
      const continuationByColumns =
        !sameHeader &&
        t.rows.length > 0 &&
        t.columns.length === prev.columns.length &&
        t.pages[0] === prevLastPage + 1 &&
        t.confidenceLabel !== "low";
      if (sameHeader && t.pages[0] === prevLastPage + 1) {
        prev.rows.push(...t.rows);
        prev.pages.push(...t.pages);
        prev.summaryRows.push(...t.summaryRows);
        prev.stats.rowCount = prev.rows.length;
        if (!prev.title && t.title) prev.title = t.title;
        continue;
      }
      if (continuationByColumns) {
        prev.rows.push(...t.rows);
        prev.pages.push(...t.pages);
        prev.stats.rowCount = prev.rows.length;
        if (!prev.title && t.title) prev.title = t.title;
        continue;
      }
    }
    out.push(t);
  }
  return out;
}

export interface ParseOptions {
  fileName?: string;
}

export async function parsePdf(data: Uint8Array, options: ParseOptions = {}): Promise<BomDocument> {
  const started = Date.now();
  const pages = await loadPages(data);
  const warnings: string[] = [];
  const scannedPages = pages.filter((p) => p.charCount < 25).map((p) => p.page);
  const allTables: BomTable[] = [];
  let counter = 0;

  for (const page of pages) {
    if (page.charCount < 25) continue;
    const blocks = findBlocks(page);
    for (const block of blocks) {
      counter++;
      const table = buildTable(block.lines, block.caption, page.page, counter);
      if (table) allTables.push(table);
    }
  }

  const stitched = stitchTables(allTables);
  stitched.forEach((t, i) => {
    t.index = i + 1;
    t.id = `t${i + 1}`;
  });

  let status: BomDocument["status"];
  if (stitched.length === 0) {
    status = scannedPages.length === pages.length || scannedPages.length > 0 ? "scanned" : "no_tables";
  } else if (scannedPages.length > 0) {
    status = "partial";
  } else {
    status = "ok";
  }

  if (scannedPages.length > 0) {
    warnings.push(
      `Page${scannedPages.length === 1 ? "" : "s"} ${scannedPages.join(", ")} contain no text layer (scanned image). OCR is required for those pages.`,
    );
  }
  if (status === "no_tables") {
    warnings.push("No table-like structure was detected. The parser looks for rows with two or more aligned columns.");
  }
  const lowConf = stitched.filter((t) => t.confidenceLabel === "low").length;
  if (lowConf > 0) warnings.push(`${lowConf} table${lowConf === 1 ? "" : "s"} scored low confidence. Review flagged rows before exporting.`);

  return {
    fileName: options.fileName ?? "document.pdf",
    pageCount: pages.length,
    status,
    scannedPages,
    tables: stitched,
    itemCount: stitched.reduce((n, t) => n + t.rows.length, 0),
    engine: "rules",
    durationMs: Date.now() - started,
    createdAt: new Date().toISOString(),
    warnings,
  };
}
