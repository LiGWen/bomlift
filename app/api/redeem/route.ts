import { NextResponse } from "next/server";
import { getOrCreateUser, licenseKeys, setPlan, toView } from "@/lib/store";
import { COOKIE_MAX_AGE, UID_COOKIE, issueUid, readUid } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Manual Pro unlock with a license key (BOMLIFT_PRO_KEYS="KEY1,KEY2").
 * Useful for pre-Stripe sales, invoices or beta testers.
 */
export async function POST(req: Request) {
  let uid = await readUid();
  const fresh = !uid;
  if (!uid) uid = issueUid();

  const keys = licenseKeys();
  if (keys.length === 0) {
    return NextResponse.json(
      { error: "redeem_disabled", message: "No license keys are configured on this deployment." },
      { status: 503 },
    );
  }

  let key = "";
  try {
    const body = await req.json();
    key = String(body?.key || "").trim();
  } catch {
    return NextResponse.json({ error: "bad_request", message: "Send { key } as JSON." }, { status: 400 });
  }
  if (!key || !keys.includes(key)) {
    return NextResponse.json({ error: "invalid_key", message: "That license key is not valid." }, { status: 400 });
  }

  await getOrCreateUser(uid);
  const updated = await setPlan(uid, "pro", {});
  const res = NextResponse.json({ ok: true, user: updated ? toView(updated) : null });
  if (fresh) res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
  return res;
}
