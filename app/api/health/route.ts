import { NextResponse } from "next/server";
import { llmAvailable } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "bomlift",
    time: new Date().toISOString(),
    features: {
      llmFallback: llmAvailable(),
      stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID),
    },
  });
}
