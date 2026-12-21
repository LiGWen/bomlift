import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy — what BOMLift keeps (almost nothing)",
  description:
    "BOMLift parses PDFs in memory for a single request and does not store your files or extracted tables.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <SiteNav />
      <main className="wrap">
        <article className="prose-page">
          <span className="eyebrow">Privacy</span>
          <h1>Your PDFs are read, not kept.</h1>
          <p style={{ marginTop: 18, fontSize: 18 }}>
            BOMLift exists to save you typing, not to build a database of your supplier prices. The whole data flow is
            short enough to explain in one screen.
          </p>

          <h2>What happens when you upload a file</h2>
          <ul>
            <li>The PDF is sent to the server for a single request and parsed in memory.</li>
            <li>The extracted table is returned to your browser and rendered there. Any edits you make live only in your browser tab.</li>
            <li>Exports are generated from the table you send back — the server does not keep a copy.</li>
            <li>Nothing from the PDF is written to disk.</li>
          </ul>

          <h2>What is stored</h2>
          <ul>
            <li>An anonymous, random browser cookie (<code>bl_uid</code>) so your free page quota survives a refresh.</li>
            <li>A counter of pages used this month, tied to that random id. No e-mail, no name, no IP log beyond what your hosting provider keeps by default.</li>
            <li>If you subscribe to Pro: your e-mail and Stripe customer id, handled by Stripe. Card data never touches BOMLift.</li>
          </ul>

          <h2>Optional LLM fallback</h2>
          <p>
            When the operator configures an LLM key, only tables that scored low confidence are sent to that provider
            as plain text lines for a second pass. The PDF itself is never sent to the model. Self-host without a key
            and nothing leaves your server.
          </p>

          <h2>Deleting your data</h2>
          <p>
            Clear the cookie (or use a private window) and the link to your quota counter is gone. Operators running
            their own instance can delete the <code>.data/store.json</code> file to wipe all counters instantly.
          </p>

          <div className="callout">
            <p style={{ margin: 0 }}>
              Questions or a data request? Open an issue on the GitHub repository and we will get back to you.
            </p>
          </div>

          <p style={{ marginTop: 30 }}>
            <Link href="/app" className="btn btn-accent">
              Back to the extractor
            </Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
