import { NextResponse } from "next/server";
import { parsePdf } from "@/lib/parser";
import { repairTableWithLLM, llmAvailable } from "@/lib/llm";
import { FREE_PAGES, PRO_PAGES, consumePages, getOrCreateUser, toView } from "@/lib/store";
import { COOKIE_MAX_AGE, UID_COOKIE, issueUid, readUid } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 25 * 1024 * 1024;

function fail(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: code, message, ...extra }, { status });
}

export async function POST(req: Request) {
  let uid = await readUid();
  const freshVisitor = !uid;
  if (!uid) uid = issueUid();

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail(400, "missing_file", "Attach a PDF file in the 'file' field.");

    const name = (file.name || "document.pdf").replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
    if (file.size === 0) return fail(400, "empty_file", "The uploaded file is empty.");
    if (file.size > MAX_BYTES) return fail(413, "too_large", "Files are limited to 25 MB.");
    if (!/\.pdf$/i.test(name) && file.type !== "application/pdf") {
      return fail(415, "not_pdf", "Only PDF files are supported.");
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
      return fail(415, "not_pdf", "This file is not a valid PDF (missing %PDF header).");
    }

    const doc = await parsePdf(new Uint8Array(buf), { fileName: name });

    // Optional LLM repair for tables the rules scored low.
    if (llmAvailable()) {
      let repaired = false;
      for (let i = 0; i < doc.tables.length; i++) {
        const t = doc.tables[i];
        if (t.confidenceLabel !== "low") continue;
        const fixed = await repairTableWithLLM(t, name);
        if (fixed) {
          doc.tables[i] = fixed;
          repaired = true;
        }
      }
      if (repaired) doc.engine = "rules+llm";
    }

    // Usage is metered per page, minimum one page per file.
    const charge = Math.max(1, doc.pageCount);
    const user = await getOrCreateUser(uid);
    const limit = user.plan === "pro" ? PRO_PAGES : FREE_PAGES;
    if (user.pagesUsed + charge > limit) {
      const res = fail(402, "quota_exceeded", `This file needs ${charge} page credits but only ${Math.max(0, limit - user.pagesUsed)} remain this month.`, {
        user: toView(user),
        needed: charge,
      }) as NextResponse;
      if (freshVisitor) res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
      return res;
    }

    const updated = await consumePages(uid, charge);
    const res = NextResponse.json({ doc, user: toView(updated), chargedPages: charge });
    if (freshVisitor) {
      res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
    }
    return res;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password/i.test(msg)) {
      return fail(422, "encrypted", "This PDF is password protected. Remove the password and upload it again.");
    }
    if (/Invalid PDF|Missing PDF|structure/i.test(msg)) {
      return fail(422, "corrupt_pdf", "The PDF could not be opened. It may be damaged or malformed.");
    }
    console.error("[parse] failed", err);
    return fail(500, "parse_failed", "Something went wrong while parsing this PDF.");
  }
}
