import type { BomTable } from "./types";

/**
 * Optional LLM repair pass. Rule-based extraction is deterministic and fast;
 * we only call a model for tables the rules scored "low", and we only accept
 * the answer when it keeps the same columns and at least 60% of the rows.
 * Without LLM_API_KEY this module is a no-op.
 */
export function llmAvailable(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export function llmModel(): string {
  return process.env.LLM_MODEL || "gpt-4o-mini";
}

export async function repairTableWithLLM(table: BomTable, fileName: string): Promise<BomTable | null> {
  if (!llmAvailable() || !table.rawLines?.length) return null;
  const base = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const headers = table.columns.map((c) => c.header);

  const system =
    "You repair BOM (bill of materials) tables extracted from supplier PDFs. " +
    "You receive the raw text lines of one table region and the column headers that were already agreed. " +
    "Return STRICT JSON only: {\"rows\": string[][]} with one array per item row, each array exactly as long as the header list. " +
    "Rules: keep values verbatim (part numbers, units, prices); merge wrapped description lines into the previous row; " +
    "drop repeated header rows, captions, notes and totals rows; never invent values; leave a cell as \"\" when empty.";

  const user = [
    `File: ${fileName}`,
    `Columns (${headers.length}): ${JSON.stringify(headers)}`,
    "Raw lines:",
    table.rawLines.join("\n"),
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: llmModel(),
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    const rows: unknown = parsed.rows;
    if (!Array.isArray(rows) || rows.length < Math.ceil(table.rows.length * 0.6)) return null;

    const cleaned: string[][] = [];
    for (const r of rows) {
      if (!Array.isArray(r)) return null;
      if (r.length !== headers.length) return null;
      const cells = r.map((c) => (c === null || c === undefined ? "" : String(c).trim()));
      if (cells.every((c) => !c)) continue;
      cleaned.push(cells);
    }
    if (cleaned.length === 0) return null;

    return {
      ...table,
      rows: cleaned.map((cells) => ({ cells, page: table.pages[0], flags: [] })),
      confidence: Math.max(table.confidence, 0.62),
      confidenceLabel: table.confidence >= 0.8 ? table.confidenceLabel : "medium",
      checks: [
        ...table.checks,
        {
          id: "llm-repair",
          status: "info",
          label: "Rows reconstructed with the LLM fallback",
          detail: `Low-confidence rule extraction was repaired by ${llmModel()}. Spot-check totals before exporting.`,
        },
      ],
      stats: { ...table.stats, rowCount: cleaned.length },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
