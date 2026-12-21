import { NextResponse } from "next/server";
import { COOKIE_MAX_AGE, UID_COOKIE, issueUid, readUid } from "@/lib/session";
import { getOrCreateUser, toView } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let uid = await readUid();
  const fresh = !uid;
  if (!uid) uid = issueUid();
  const user = await getOrCreateUser(uid);
  const res = NextResponse.json({ user: toView(user) });
  if (fresh) {
    res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
  }
  return res;
}
