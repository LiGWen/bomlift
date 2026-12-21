import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePdf } from "../lib/parser";

async function main() {
  const root = join(process.cwd(), "public", "samples");
  const files = ["nx-240-connector-bom.pdf", "pv-9-inverter-rfq.pdf", "br-3-hardware-kit.pdf"];
  const dump = process.argv.includes("--dump");

  for (const f of files) {
    const doc = await parsePdf(new Uint8Array(readFileSync(join(root, f))), { fileName: f });
    console.log(`\n=== ${f} | status=${doc.status} | pages=${doc.pageCount} | tables=${doc.tables.length} | items=${doc.itemCount} | ${doc.durationMs}ms`);
    for (const t of doc.tables) {
      console.log(`  table ${t.index} "${t.title ?? ""}" pages=${t.pages.join(",")} cols=${t.columns.length} rows=${t.rows.length} conf=${t.confidence}(${t.confidenceLabel})`);
      console.log(`  header: ${t.columns.map((c) => `${c.header}[${c.role}/${c.type}]`).join(" | ")}`);
      for (const r of t.rows) console.log(`    ${r.flags.length ? "!" + r.flags.join(",") + " " : "  "}${r.cells.join(" | ")}`);
      for (const s of t.summaryRows) console.log(`    SUM(p${s.page}): ${s.cells.join(" | ")}`);
      console.log(`  checks: ${t.checks.map((c) => `${c.id}:${c.status}`).join(", ")}`);
      for (const c of t.checks) console.log(`    - ${c.label}: ${c.detail}`);
    }
    if (doc.warnings.length) console.log("  warnings:", doc.warnings.join(" / "));
    if (dump) console.log(JSON.stringify(doc, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
