import Link from "next/link";
import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import PricingCards from "@/components/PricingCards";
import { ArrowRightIcon, CheckIcon, LockIcon, BoltIcon, DocIcon } from "@/components/Icons";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const PAPER_ROWS = [
  ["1", "NB-CON-2401", "Board-to-board connector, 20 pin", "2", "3.70"],
  ["2", "NB-CON-2402", "Board-to-board connector, 40 pin", "1", "2.42"],
  ["3", "NB-CAP-1005", "MLCC 100nF 50V X7R 0402", "120", "0.50"],
  ["4", "NB-RES-4701", "Thick film resistor 4K7 1% 0603", "80", "0.17"],
  ["5", "NB-IC-8820", "MCU, ARM Cortex-M0+, 64KB flash, LQFP-48", "1", "3.15"],
  ["6", "NB-CRY-1600", "Crystal 16.000MHz 20pF SMD 3225", "1", "0.21"],
];

const OUT_ROWS = [
  ["1", "NB-CON-2401", "Board-to-board connector, 20 pin", "2", "3.70"],
  ["2", "NB-CON-2402", "Board-to-board connector, 40 pin", "1", "2.42"],
  ["3", "NB-CAP-1005", "MLCC 100nF 50V X7R 0402", "120", "0.50"],
  ["4", "NB-RES-4701", "Thick film resistor 4K7 1% 0603", "80", "0.17"],
  ["5", "NB-IC-8820", "MCU, ARM Cortex-M0+, 64KB…", "1", "3.15"],
];

const FAQS: [string, string][] = [
  [
    "Is it actually free?",
    "Yes. Every visitor gets 10 pages per month with all extraction features and checks, no account required. Pro is $19/month for 500 pages plus styled Excel exports.",
  ],
  [
    "Do you store my PDFs?",
    "No. The file is parsed in memory while your request is running and then discarded. We only keep an anonymous browser cookie and a page counter so the free quota works.",
  ],
  [
    "What happens with scanned PDFs?",
    "They are flagged, not faked. A scan has no text layer, so BOMLift reports it as scanned and asks for OCR or a digital copy instead of inventing rows. If you can select text in a PDF viewer, BOMLift can read it.",
  ],
  [
    "Which tables work best?",
    "Any table whose rows hold two or more aligned columns — ruled or borderless, right-aligned numbers, decimal commas, tables spanning several pages. Headers merged across several data columns are only used as captions, so review those tables once.",
  ],
  [
    "Can I self-host it?",
    "Yes. BOMLift is MIT-licensed: Node.js or Docker, one command to start, optional Stripe and OpenAI-compatible keys via environment variables. The install guide is in the repository.",
  ],
  [
    "What formats can I export?",
    "CSV (UTF-8 with BOM, ready for Excel), XLSX with a styled Items sheet and a Summary sheet, and JSON for scripts and pipelines. Edits you make in the table are included in every export.",
  ],
];

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "BOMLift",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Extracts bill-of-materials and parts tables from supplier PDF spec sheets into CSV, Excel or JSON, with qty × price checks.",
        offers: [
          { "@type": "Offer", price: "0", priceCurrency: "USD", name: "Free" },
          { "@type": "Offer", price: "19", priceCurrency: "USD", name: "Pro" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  return (
    <>
      <SiteNav />
      <main>
        {/* ------------------------------------------------------------ hero */}
        <section className="hero">
          <div className="wrap hero-grid">
            <div>
              <span className="eyebrow">PDF → CSV · Bill of materials</span>
              <h1>
                PDFs in.
                <br />
                <em>Clean BOM</em> out.
              </h1>
              <p className="lead">
                Upload a supplier spec sheet or quote. BOMLift rebuilds the parts table from the text layer, stitches
                multi-page bills of materials, checks qty × price against the printed totals, and hands you CSV, Excel
                or JSON — in seconds.
              </p>
              <div className="hero-cta">
                <Link href="/app" className="btn btn-accent">
                  Extract a BOM — free <ArrowRightIcon />
                </Link>
                <Link href="/app?sample=nx-240-connector-bom.pdf" className="btn btn-ghost">
                  Try a sample file
                </Link>
              </div>
              <div className="hero-meta">
                <span>
                  <CheckIcon /> 10 pages free every month
                </span>
                <span>
                  <CheckIcon /> No signup
                </span>
                <span>
                  <LockIcon /> Files never stored
                </span>
              </div>
            </div>

            <div className="stage" aria-hidden="true">
              <div className="sheet">
                <div className="sheet-bar">
                  <i /> PDF · nx-240-connector-bom.pdf
                </div>
                <div className="sheet-title">NX-240 Board-to-Board Adapter</div>
                <div className="sheet-sub">Bill of Materials · Rev C · 12 Nov 2026 · Page 1 / 2</div>
                <div className="paper-table">
                  <div className="paper-row head">
                    <span>Pos</span>
                    <span>Part number</span>
                    <span>Description</span>
                    <span>Qty</span>
                    <span>Total</span>
                  </div>
                  {PAPER_ROWS.map((r) => (
                    <div className="paper-row" key={r[0]}>
                      {r.map((c, i) => (
                        <span key={i}>{c}</span>
                      ))}
                    </div>
                  ))}
                  <div className="paper-row faded">
                    <span>…</span>
                    <span>…</span>
                    <span>…</span>
                    <span>…</span>
                    <span>…</span>
                  </div>
                  <div className="paper-row total">
                    <span />
                    <span />
                    <span>Total (excl. tax)</span>
                    <span />
                    <span>10.84</span>
                  </div>
                </div>
              </div>

              <div className="bridge">
                <svg viewBox="0 0 54 30" fill="none">
                  <path d="M2 15h42" stroke="currentColor" strokeWidth="3" />
                  <path d="M34 5l12 10-12 10" stroke="currentColor" strokeWidth="3" />
                </svg>
              </div>

              <div className="card-out">
                <span className="float-tag" style={{ top: -17, right: 10, transform: "rotate(2.5deg)" }}>
                  3 checks passed
                </span>
                <div className="card-out-head">
                  <span className="chip dark">BOM · 13 items</span>
                  <span className="chip ok">
                    <CheckIcon width={10} height={10} /> stitched p.1–2
                  </span>
                </div>
                <div className="data-table-mini">
                  <div className="row head">
                    <span>#</span>
                    <span>Part</span>
                    <span>Description</span>
                    <span className="num">Qty</span>
                    <span className="num">Total</span>
                  </div>
                  {OUT_ROWS.map((r, i) => (
                    <div className={`row ${i % 2 ? "alt" : ""}`} key={r[0]}>
                      <span>{r[0]}</span>
                      <span>{r[1]}</span>
                      <span>{r[2]}</span>
                      <span className="num">{r[3]}</span>
                      <span className="num">{r[4]}</span>
                    </div>
                  ))}
                  <div className="row alt">
                    <span>…</span>
                    <span>NB-SH-0020</span>
                    <span>EMI shield can, 30x22x3.2mm</span>
                    <span className="num">1</span>
                    <span className="num">0.28</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="strip" aria-hidden="true">
            <div className="strip-inner">
              {[0, 1].flatMap((dup) =>
                ["SPEC SHEETS", "SUPPLIER QUOTES", "PACKING LISTS", "CONNECTOR DATASHEETS", "PCB BOMs", "RFQ TABLES"].map(
                  (t) => <span key={`${dup}-${t}`}>{t}</span>,
                ),
              )}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- problem */}
        <section className="section wrap" id="why">
          <div className="section-head">
            <span className="eyebrow">Why this is annoying</span>
            <h2>Copy-paste breaks the moment the table stops being tidy.</h2>
            <p>
              Supplier PDFs are generated by a dozen different tools and none of them agree on how a table should look.
              BOMLift was built around the three failures that stop generic converters cold.
            </p>
          </div>
          <div className="cards-3">
            <article className="card">
              <div className="mini-rule" />
              <div className="num">01 / NO GRID</div>
              <h3>Borderless tables</h3>
              <p>
                Half of the quotes you get have no cell borders, just aligned text. BOMLift rebuilds columns from
                character positions and right-edge clusters, so whitespace-aligned parts lists come out as real rows —
                including cells that a PDF reader glued together.
              </p>
            </article>
            <article className="card">
              <div className="mini-rule" />
              <div className="num">02 / LONG TABLES</div>
              <h3>BOMs that run across pages</h3>
              <p>
                Page footers, repeated headers, a subtotal per page. Tables are stitched across pages, repeated header
                rows are dropped and each page subtotal is reconciled against that page&apos;s own rows — not a
                misleading document-wide sum.
              </p>
            </article>
            <article className="card">
              <div className="mini-rule" />
              <div className="num">03 / SCANS</div>
              <h3>Scans get flagged, not faked</h3>
              <p>
                No text layer means no signal. Instead of hallucinating plausible-looking rows, scanned pages are
                reported as scanned with a clear warning, so you know to run OCR or ask for a digital copy. Every table
                carries a confidence score and a review list.
              </p>
            </article>
          </div>
        </section>

        {/* ----------------------------------------------------------- how */}
        <section className="section wrap" id="how">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>Three moves, about ten seconds.</h2>
          </div>
          <div className="steps">
            <div className="step">
              <span className="step-no">1</span>
              <h3>Drop the PDF</h3>
              <p>
                Drag a spec sheet, quote or BOM onto the page, or click one of the bundled sample files. Text-layer
                PDFs are parsed in memory; password-protected files get a straight error instead of an empty table.
              </p>
            </div>
            <div className="step">
              <span className="step-no">2</span>
              <h3>Read the flags</h3>
              <p>
                Rows where qty × unit price does not add up turn amber. Duplicate MPNs, missing part numbers and a
                printed total that disagrees are listed on the side. Click any cell to fix it before exporting.
              </p>
            </div>
            <div className="step">
              <span className="step-no">3</span>
              <h3>Export clean</h3>
              <p>
                <code>CSV</code> with UTF-8 BOM for Excel, <code>XLSX</code> with a styled Items sheet and a Summary
                sheet, or <code>JSON</code> for your own scripts. Your inline edits are what gets exported.
              </p>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------- checks */}
        <section className="section wrap" id="checks">
          <div className="section-head">
            <span className="eyebrow">Built-in reconciliation</span>
            <h2>It doesn&apos;t just read the table. It checks it.</h2>
            <p>
              Extraction you cannot trust is worse than no extraction. Every table runs through the same set of
              deterministic checks the moment it is parsed.
            </p>
          </div>
          <div className="board">
            <div className="board-head">
              <span>Check log — table 1 of 1</span>
              <span>deterministic · runs on every upload</span>
            </div>
            <div className="board-row">
              <span className="tick">✓</span>
              <strong>Header row detected</strong>
              <span className="desc">
                Headers are mapped to roles — part number, description, qty, unit price, total — in English, German,
                Spanish, French and Chinese.
              </span>
            </div>
            <div className="board-row">
              <span className="tick">✓</span>
              <strong>Qty × unit price = line total</strong>
              <span className="desc">
                Every row that has all three numbers is multiplied and compared with a one-cent tolerance. Mismatching
                rows are flagged in the table, not silently corrected.
              </span>
            </div>
            <div className="board-row">
              <span className="tick">✓</span>
              <strong>Printed totals reconciled per page</strong>
              <span className="desc">
                The subtotal printed in the PDF is compared with the sum of that page&apos;s line items. A second
                subtotal on page 2 is checked against page 2, not against the whole document.
              </span>
            </div>
            <div className="board-row warn">
              <span className="tick">!</span>
              <strong>Duplicate and missing part numbers</strong>
              <span className="desc">
                Repeated MPNs (often a doubled line or an alternative component) are listed with counts, and rows
                without a part number are kept but marked “no-part”.
              </span>
            </div>
            <div className="board-row">
              <span className="tick">✓</span>
              <strong>Wrapped descriptions stay together</strong>
              <span className="desc">
                Continuation lines such as a second description row are merged into the row above instead of becoming
                phantom items.
              </span>
            </div>
            <div className="board-row">
              <span className="tick">✓</span>
              <strong>Confidence score per table</strong>
              <span className="desc">
                Header presence, row structure, anchor alignment and cleanliness combine into a 0–100 score, and
                anything under 55 is labelled “needs review”.
              </span>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------- use cases */}
        <section className="section wrap" id="use-cases">
          <div className="section-head">
            <span className="eyebrow">Who uses it</span>
            <h2>For people who read spec sheets for a living.</h2>
          </div>
          <div className="audience">
            <Link href="/use-cases/bom-pdf-to-excel">
              <div className="k">Hardware buying</div>
              <h3>BOM PDF → Excel</h3>
              <p>Turn a two-page assembly BOM into a sheet you can pivot, price and send back.</p>
            </Link>
            <Link href="/use-cases/supplier-quote-pdf-to-csv">
              <div className="k">EMS quoting</div>
              <h3>Supplier quotes</h3>
              <p>Right-aligned prices, decimal commas and a total you can reconcile before you commit.</p>
            </Link>
            <Link href="/use-cases/connector-datasheet-extraction">
              <div className="k">Component engineering</div>
              <h3>Connector datasheets</h3>
              <p>Pin counts, part numbers and quantities out of dense connector and module spec sheets.</p>
            </Link>
            <Link href="/use-cases/packing-list-to-csv">
              <div className="k">Logistics &amp; kitting</div>
              <h3>Packing lists</h3>
              <p>Short wiring and hardware kits into a clean CSV for receiving and stock checks.</p>
            </Link>
          </div>
        </section>

        {/* ------------------------------------------------------- pricing */}
        <section className="section wrap" id="pricing">
          <div className="section-head">
            <span className="eyebrow">Pricing</span>
            <h2>Pricing that fits a side project.</h2>
            <p>Start free on real quotes. Upgrade when a PDF pays for itself — which for most buyers is the first one.</p>
          </div>
          <PricingCards />
        </section>

        {/* ----------------------------------------------------------- faq */}
        <section className="section wrap" id="faq">
          <div className="section-head">
            <span className="eyebrow">Questions</span>
            <h2>Straight answers.</h2>
          </div>
          <div className="faq">
            {FAQS.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------- CTA band */}
        <div className="wrap">
          <div className="cta-band">
            <div>
              <h2>Send your ugliest spec sheet.</h2>
              <p>
                If BOMLift gets something wrong, the flags will tell you exactly where. Start with the bundled NX-240
                connector BOM and see the whole flow in one click.
              </p>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/app" className="btn">
                Open the extractor <ArrowRightIcon />
              </Link>
              <a className="btn btn-ghost" href="/samples/nx-240-connector-bom.pdf" download>
                <DocIcon /> Sample PDF
              </a>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
