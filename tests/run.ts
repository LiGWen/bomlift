import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePdf, toNumber } from "../lib/parser";
import type { BomDocument, BomTable } from "../lib/types";

const samplesDir = join(process.cwd(), "public", "samples");
const fixturesDir = join(process.cwd(), "tests", "fixtures");
let passed = 0;

async function load(dir: string, file: string): Promise<BomDocument> {
  return parsePdf(new Uint8Array(readFileSync(join(dir, file))), { fileName: file });
}

function check(name: string, doc: BomDocument, t: BomTable) {
  const find = (id: string) => t.checks.find((c) => c.id === id);
  assert.ok(t.rows.length > 0, `${name}: expected rows`);
  assert.ok(t.confidence >= 0.8, `${name}: expected high confidence, got ${t.confidence}`);
  assert.ok(t.columns.every((c) => c.header && !c.header.startsWith("Column ")), `${name}: every column needs a header`);
  void find;
}

const tests: [string, () => Promise<void>][] = [
  [
    "number parsing handles US, EU and parenthesised values",
    async () => {
      assert.equal(toNumber("1,234.50"), 1234.5);
      assert.equal(toNumber("0,85"), 0.85);
      assert.equal(toNumber("1.234,56"), 1234.56);
      assert.equal(toNumber("(12.40)"), -12.4);
      assert.equal(toNumber("$ 3.70"), 3.7);
      assert.equal(toNumber("n/a"), null);
    },
  ],
  [
    "multi-page ruled BOM: stitched, repeated header removed, totals reconciled per page",
    async () => {
      const doc = await load(samplesDir, "nx-240-connector-bom.pdf");
      assert.equal(doc.status, "ok");
      assert.equal(doc.pageCount, 2);
      assert.equal(doc.tables.length, 1);
      const t = doc.tables[0];
      check("nx-240", doc, t);
      assert.equal(t.rows.length, 13);
      assert.deepEqual(t.pages, [1, 2]);
      assert.deepEqual(t.columns.map((c) => c.header), ["Pos", "Part number", "Description", "Qty", "Unit (USD)", "Total (USD)"]);
      assert.deepEqual(t.columns.map((c) => c.role), ["index", "part", "description", "qty", "unitPrice", "total"]);
      assert.equal(t.columns[4].currency, "USD");
      assert.equal(t.rows[0].cells[1], "NB-CON-2401");
      assert.equal(t.rows[12].cells[1], "NB-SH-0020");
      assert.equal(t.rows[12].page, 2);
      assert.equal(t.summaryRows.length, 2);
      assert.equal(t.checks.find((c) => c.id === "line-math")?.status, "pass");
      assert.equal(t.checks.find((c) => c.id === "printed-total")?.status, "pass");
      assert.ok((t.title ?? "").includes("NX-240"));
      // repeated header row must not leak into the items
      assert.ok(!t.rows.some((r) => r.cells.includes("Part number")));
    },
  ],
  [
    "borderless table: wrapped descriptions merged, squeezed cells split back",
    async () => {
      const doc = await load(samplesDir, "pv-9-inverter-rfq.pdf");
      const t = doc.tables[0];
      check("pv-9", doc, t);
      assert.equal(t.columns.length, 7);
      assert.equal(t.rows.length, 8);
      assert.equal(t.rows[0].cells[1], "ST-LM5164");
      assert.equal(t.rows[0].cells[2], "Sync buck converter, 3-40V, 3A, low Iq, always-on rails");
      assert.equal(t.rows[0].cells[3], "MSOP-10");
      assert.equal(t.rows[0].cells[4], "2");
      assert.equal(t.rows[3].cells[1], "VISHAY-SS");
      assert.equal(t.rows[3].cells[2], "Schottky diode 100V 5A, low Vf AEC-Q101 qualified");
      assert.equal(t.rows[3].cells[3], "DO-214AA");
      assert.equal(t.rows[3].cells[4], "6");
      assert.equal(t.rows[7].cells[1], "NORGREN-T8");
      assert.equal(t.summaryRows.length, 1);
      assert.equal(t.checks.find((c) => c.id === "printed-total")?.status, "pass");
      assert.equal(t.checks.find((c) => c.id === "line-math")?.status, "pass");
    },
  ],
  [
    "packing list: short table with narrow columns and mixed text",
    async () => {
      const doc = await load(samplesDir, "br-3-hardware-kit.pdf");
      const t = doc.tables[0];
      check("br-3", doc, t);
      assert.equal(t.rows.length, 7);
      assert.equal(t.columns[0].role, "part");
      assert.equal(t.rows[1].cells[1], "M5x16 socket head cap screw, zinc plated");
      assert.equal(t.rows[1].cells[2], "4");
      assert.equal(t.rows[6].cells[0], "CR-DOC-01");
    },
  ],
  [
    "right-aligned EUR quote: columns, decimal commas, flagged math, duplicate and missing part",
    async () => {
      const doc = await load(fixturesDir, "fx-7-relay-quote.pdf");
      const t = doc.tables[0];
      assert.equal(t.columns.length, 6);
      assert.deepEqual(t.columns.map((c) => c.role), ["index", "part", "description", "qty", "unitPrice", "total"]);
      assert.equal(t.columns[4].currency, "EUR");
      assert.equal(t.rows.length, 5);
      assert.equal(t.rows[0].cells[5], "8,50");
      assert.equal(t.rows[0].cells[3], "10");
      assert.equal(toNumber(t.rows[0].cells[4]), 0.85);
      assert.ok(t.rows[2].flags.includes("mismatch"), "row 3 should be flagged as mismatched");
      assert.ok(t.rows[4].flags.includes("no-part"), "row 5 should be flagged as missing a part number");
      assert.equal(t.checks.find((c) => c.id === "line-math")?.status, "warn");
      assert.equal(t.checks.find((c) => c.id === "duplicate-part")?.status, "info");
      assert.equal(t.checks.find((c) => c.id === "printed-total")?.status, "pass");
      assert.equal(t.summaryRows.length, 1);
    },
  ],
  [
    "scanned page without a text layer is reported as scanned, not as empty garbage",
    async () => {
      const doc = await load(fixturesDir, "hx-12-scanned.pdf");
      assert.equal(doc.status, "scanned");
      assert.deepEqual(doc.scannedPages, [1]);
      assert.equal(doc.tables.length, 0);
      assert.equal(doc.itemCount, 0);
      assert.ok(doc.warnings.some((w) => /OCR/.test(w)));
    },
  ],
  [
    "prose document yields no tables and says so explicitly",
    async () => {
      const doc = await load(fixturesDir, "quality-policy-prose.pdf");
      assert.equal(doc.status, "no_tables");
      assert.equal(doc.tables.length, 0);
      assert.ok(doc.warnings.length > 0);
    },
  ],
];

async function main() {
  for (const [name, fn] of tests) {
    try {
      await fn();
      passed++;
      console.log(`  ok  ${name}`);
    } catch (err) {
      console.error(`FAIL  ${name}`);
      throw err;
    }
  }
  console.log(`\n${passed}/${tests.length} tests passed`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
