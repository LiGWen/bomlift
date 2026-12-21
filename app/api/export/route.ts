import { NextResponse } from "next/server";
import { toCsv, toJson, toXlsx } from "@/lib/export";
import type { BomDocument } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MIME: Record<string, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  json: "application/json; charset=utf-8",
};

function sanitizeBase(name: string): string {
  return (name || "bom")
    .replace(/\.pdf$/i, "")
    .replace(/[^\w\u4e00-\u9fff.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "bom";
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const format = String(body?.format || "").toLowerCase();
    const doc = body?.doc as BomDocument | undefined;
    if (!doc || !Array.isArray(doc.tables) || doc.tables.length === 0) {
      return NextResponse.json({ error: "empty_document", message: "Nothing to export." }, { status: 400 });
    }
    if (!MIME[format]) {
      return NextResponse.json({ error: "bad_format", message: "format must be csv, xlsx or json." }, { status: 400 });
    }
    if (JSON.stringify(doc).length > 8_000_000) {
      return NextResponse.json({ error: "too_large", message: "Document payload is too large to export." }, { status: 413 });
    }

    const base = sanitizeBase(doc.fileName || "bom");
    let payload: Buffer | string;
    if (format === "csv") payload = toCsv(doc);
    else if (format === "xlsx") payload = await toXlsx(doc);
    else payload = toJson(doc);

    const bodyOut = typeof payload === "string" ? payload : new Uint8Array(payload);
    return new Response(bodyOut as BodyInit, {
      status: 200,
      headers: {
        "content-type": MIME[format],
        "content-disposition": `attachment; filename="${base}-bom.${format}"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    console.error("[export] failed", err);
    return NextResponse.json({ error: "export_failed", message: "Could not build the export." }, { status: 500 });
  }
}
