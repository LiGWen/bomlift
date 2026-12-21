import { NextResponse } from "next/server";
import Stripe from "stripe";
import { COOKIE_MAX_AGE, UID_COOKIE, issueUid, readUid } from "@/lib/session";
import { getOrCreateUser } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let uid = await readUid();
  const fresh = !uid;
  if (!uid) uid = issueUid();

  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_ID;
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

  if (!secret || !price) {
    const res = NextResponse.json(
      {
        demo: true,
        message:
          "Stripe is not configured on this deployment. Set STRIPE_SECRET_KEY and STRIPE_PRICE_ID to accept live payments.",
      },
      { status: 200 },
    );
    if (fresh) res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
    return res;
  }

  let email: string | undefined;
  try {
    const body = await req.json();
    if (body?.email && typeof body.email === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) {
      email = body.email;
    }
  } catch {
    /* empty body is fine */
  }

  await getOrCreateUser(uid);
  const stripe = new Stripe(secret);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      success_url: `${origin}/app?upgraded=1`,
      cancel_url: `${origin}/pricing?canceled=1`,
      client_reference_id: uid,
      customer_email: email,
      allow_promotion_codes: true,
      metadata: { uid },
      subscription_data: { metadata: { uid } },
    });
    const res = NextResponse.json({ url: session.url });
    if (fresh) res.cookies.set(UID_COOKIE, uid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
    return res;
  } catch (err) {
    console.error("[checkout] stripe error", err);
    return NextResponse.json(
      { error: "checkout_failed", message: "Could not start checkout. Check the Stripe configuration." },
      { status: 502 },
    );
  }
}
