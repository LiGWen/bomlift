import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap" style={{ minHeight: "70vh", display: "flex", alignItems: "center" }}>
      <div style={{ padding: "80px 0" }}>
        <span className="eyebrow">Error 404</span>
        <h1 style={{ fontSize: "clamp(48px, 8vw, 104px)", letterSpacing: "-0.04em", lineHeight: 0.95, margin: "18px 0 0" }}>
          Cell not found.
        </h1>
        <p style={{ margin: "18px 0 0", color: "var(--ink-2)", fontSize: 18, maxWidth: 480 }}>
          This row was empty in the source table. Head back to the extractor and drop a PDF instead.
        </p>
        <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
          <Link href="/" className="btn btn-accent">
            Home
          </Link>
          <Link href="/app" className="btn btn-ghost">
            Open the extractor
          </Link>
        </div>
      </div>
    </main>
  );
}
