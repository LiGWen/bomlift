import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import PricingCards from "@/components/PricingCards";

export const metadata: Metadata = {
  title: "Pricing — free 10 pages, Pro $19/month",
  description:
    "BOMLift is free for 10 pages a month with every extraction feature. Pro is $19/month for 500 pages, styled XLSX exports and the LLM fallback.",
  alternates: { canonical: "/pricing" },
};

const BILLING_FAQ: [string, string][] = [
  [
    "What counts as a page?",
    "One PDF page. A 3-page spec sheet uses 3 credits; a scanned page still counts because we had to inspect it. Files that fail validation (not a PDF, password protected) are never charged.",
  ],
  [
    "When does the free quota reset?",
    "On the 1st of each month, UTC. Unused pages do not roll over.",
  ],
  [
    "How do I cancel Pro?",
    "Pro is a normal Stripe subscription — cancel from the receipt e-mail or the Stripe customer portal and you keep Pro until the end of the period. No e-mails to write.",
  ],
  [
    "Can I pay without Stripe?",
    "Yes. License keys work on the Pricing page: buy by invoice or DM, we hand you a key, you redeem it in this browser. Keys are configured by the operator with BOMLIFT_PRO_KEYS.",
  ],
  [
    "Do you offer a team plan?",
    "Not yet. If you need shared seats or an API, reply to your receipt and we will set something up manually.",
  ],
];

export default function PricingPage({ searchParams }: { searchParams: Promise<{ canceled?: string }> }) {
  return (
    <>
      <SiteNav />
      <main className="wrap">
        <section className="prose-page" style={{ maxWidth: 860 }}>
          <span className="eyebrow">Pricing</span>
          <h1>Pay for pages, not for seats.</h1>
          <p style={{ marginTop: 16, fontSize: 18 }}>
            Every extraction feature and every check is in the free plan. Pro simply raises the ceiling and adds
            spreadsheet-grade exports — because the fastest way to know BOMLift works is to run it on your own worst
            PDF.
          </p>
        </section>

        <PricingCards />

        <section className="section" style={{ paddingTop: 64 }}>
          <div className="section-head">
            <span className="eyebrow">Billing questions</span>
            <h2>Before you type a card number.</h2>
          </div>
          <div className="faq">
            {BILLING_FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <p style={{ marginTop: 26, fontFamily: "var(--mono)", fontSize: 12, color: "var(--muted)" }}>
            Prices in USD. Stripe handles cards, receipts and taxes.{" "}
            <Link href="/app" style={{ textDecoration: "underline" }}>
              Open the extractor
            </Link>{" "}
            to spend your free pages first.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
