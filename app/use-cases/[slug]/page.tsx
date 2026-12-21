import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { USE_CASES, getUseCase } from "@/lib/usecases";
import { ArrowRightIcon, CheckIcon } from "@/components/Icons";

export function generateStaticParams() {
  return USE_CASES.map((u) => ({ slug: u.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const uc = getUseCase(slug);
  if (!uc) return {};
  return {
    title: uc.title,
    description: uc.metaDescription,
    alternates: { canonical: `/use-cases/${uc.slug}` },
    openGraph: {
      title: uc.title,
      description: uc.metaDescription,
      url: `/use-cases/${uc.slug}`,
    },
  };
}

export default async function UseCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const uc = getUseCase(slug);
  if (!uc) notFound();

  const others = USE_CASES.filter((u) => u.slug !== uc.slug);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: uc.h1,
    description: uc.metaDescription,
    articleSection: uc.kicker,
  };

  return (
    <>
      <SiteNav />
      <main className="wrap">
        <article className="prose-page">
          <span className="eyebrow">{uc.kicker}</span>
          <h1>{uc.h1}</h1>
          <p style={{ marginTop: 18, fontSize: 18.5 }}>{uc.intro}</p>

          <div className="callout">
            <div className="mono" style={{ fontSize: 11.5, letterSpacing: "0.1em", color: "var(--muted)" }}>
              TRY IT ON A SAMPLE
            </div>
            <p style={{ margin: "8px 0 16px", fontSize: 16, color: "var(--ink)" }}>{uc.sampleLabel}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href={`/app?sample=${uc.sample}`} className="btn btn-accent">
                Run this sample <ArrowRightIcon />
              </Link>
              <a href={`/samples/${uc.sample}`} className="btn btn-ghost" download>
                Download the PDF
              </a>
            </div>
          </div>

          {uc.sections.map((s) => (
            <section key={s.h2}>
              <h2>{s.h2}</h2>
              {s.paras.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
              {s.bullets && (
                <ul>
                  {s.bullets.map((b) => (
                    <li key={b} style={{ marginBottom: 6 }}>
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="cta-band" style={{ marginTop: 56, padding: "30px 28px" }}>
            <div>
              <h2 style={{ fontSize: 26 }}>{uc.closing}</h2>
            </div>
            <Link href={`/app?sample=${uc.sample}`} className="btn">
              Open the extractor <ArrowRightIcon />
            </Link>
          </div>

          <section style={{ marginTop: 56 }}>
            <div className="mono" style={{ fontSize: 11.5, letterSpacing: "0.12em", color: "var(--muted)" }}>
              MORE USE CASES
            </div>
            <ul style={{ listStyle: "none", padding: 0, marginTop: 14, display: "grid", gap: 10 }}>
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/use-cases/${o.slug}`} style={{ fontWeight: 600 }}>
                    <CheckIcon style={{ display: "inline", marginRight: 8, verticalAlign: "-1px" }} />
                    {o.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </article>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
