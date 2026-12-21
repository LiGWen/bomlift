"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BomDocument, BomTable } from "@/lib/types";
import { ArrowRightIcon, CheckIcon, UploadIcon } from "./Icons";

interface Quota {
  plan: "free" | "pro";
  used: number;
  limit: number;
  remaining: number;
}

interface SampleFile {
  file: string;
  label: string;
  note: string;
}

const SAMPLES: SampleFile[] = [
  { file: "nx-240-connector-bom.pdf", label: "NX-240 connector BOM", note: "2 pages · ruled · repeated header" },
  { file: "pv-9-inverter-rfq.pdf", label: "PV-9 inverter RFQ", note: "borderless · wrapped cells" },
  { file: "fx-7-relay-quote.pdf", label: "FX-7 relay quote", note: "EUR · right-aligned numbers" },
  { file: "br-3-hardware-kit.pdf", label: "BR-3 hardware kit", note: "packing list · 4 columns" },
  { file: "hx-12-scanned.pdf", label: "HX-12 scanned quote", note: "image-only · flagged as scan" },
];

const PROGRESS_STEPS = ["Reading the text layer", "Rebuilding the table grid", "Checking totals and duplicates"];

const ROLE_LABEL: Record<string, string> = {
  index: "index",
  part: "part no.",
  description: "description",
  qty: "qty",
  unitPrice: "unit price",
  total: "line total",
  manufacturer: "brand",
  package: "package",
  reference: "ref",
  other: "value",
};

function parseNum(raw: string): number | null {
  if (!raw) return null;
  let s = raw.trim();
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$€£¥\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d+,\d{1,3}$/.test(s)) s = s.replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

function fileToBaseName(name: string): string {
  return name.replace(/\.pdf$/i, "").replace(/[^\w\u4e00-\u9fff.-]+/g, "-") || "bom";
}

export default function Workspace() {
  const [quota, setQuota] = useState<Quota | null>(null);
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [doc, setDoc] = useState<BomDocument | null>(null);
  const [workingName, setWorkingName] = useState("");
  const [stepIdx, setStepIdx] = useState(0);
  const [activeTable, setActiveTable] = useState(0);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<{ title: string; message: string; upgrade?: boolean } | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const bootRef = useRef(false);

  const refreshQuota = useCallback(async (): Promise<Quota | null> => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      const data = await res.json();
      if (data?.user) {
        setQuota(data.user);
        return data.user as Quota;
      }
    } catch {
      /* offline: quota stays unknown */
    }
    return null;
  }, []);

  const runFile = useCallback(async (file: File) => {
    setPhase("working");
    setError(null);
    setNotice(null);
    setDoc(null);
    setWorkingName(file.name);
    setStepIdx(0);
    const started = Date.now();

    try {
      const fd = new FormData();
      fd.append("file", file);
      const [res] = await Promise.all([
        fetch("/api/parse", { method: "POST", body: fd }),
        new Promise((r) => setTimeout(r, 1100)),
      ]);
      const data = await res.json().catch(() => ({}));
      const elapsed = Date.now() - started;
      if (elapsed < 1100) await new Promise((r) => setTimeout(r, 1100 - elapsed));

      if (!res.ok) {
        if (data.user) setQuota(data.user);
        const titles: Record<string, string> = {
          quota_exceeded: "Page limit reached for this month",
          encrypted: "Password-protected PDF",
          not_pdf: "That is not a PDF",
          corrupt_pdf: "Could not open this PDF",
          too_large: "File too large",
          parse_failed: "Parsing failed",
        };
        setError({
          title: titles[data.error] || "Upload failed",
          message: data.message || "Something went wrong. Try again.",
          upgrade: data.error === "quota_exceeded",
        });
        setPhase("idle");
        return;
      }
      setDoc(data.doc as BomDocument);
      if (data.user) setQuota(data.user);
      setActiveTable(0);
      setPhase("done");
    } catch {
      setError({ title: "Network error", message: "The upload did not reach the server. Check your connection and retry." });
      setPhase("idle");
    }
  }, []);

  const loadSample = useCallback(
    async (name: string) => {
      setPhase("working");
      setWorkingName(name);
      setNotice(null);
      setError(null);
      try {
        const res = await fetch(`/samples/${name}`);
        if (!res.ok) throw new Error("sample missing");
        const blob = await res.blob();
        await runFile(new File([blob], name, { type: "application/pdf" }));
      } catch {
        setError({ title: "Sample unavailable", message: "The bundled sample could not be loaded. Drop your own PDF instead." });
        setPhase("idle");
      }
    },
    [runFile],
  );

  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const upgraded = params.get("upgraded") === "1";
    const sample = params.get("sample");

    (async () => {
      const q = await refreshQuota();
      if (upgraded) {
        setNotice({
          kind: q?.plan === "pro" ? "ok" : "info",
          text:
            q?.plan === "pro"
              ? "Payment received — Pro is active on this browser."
              : "Thanks! Your payment is processing; Pro will switch on in a few seconds.",
        });
        if (q?.plan !== "pro") {
          setTimeout(() => {
            void refreshQuota().then((again) => {
              if (again?.plan === "pro") setNotice({ kind: "ok", text: "Pro is now active. Enjoy the extra pages." });
            });
          }, 2800);
        }
        window.history.replaceState({}, "", "/app");
      }
      if (sample && SAMPLES.some((s) => s.file === sample)) {
        void loadSample(sample);
      }
    })();
  }, [loadSample, refreshQuota]);

  useEffect(() => {
    if (phase !== "working") return;
    const timer = setInterval(() => setStepIdx((i) => Math.min(i + 1, PROGRESS_STEPS.length - 1)), 480);
    return () => clearInterval(timer);
  }, [phase]);

  // Reset stuck "working" state if the file dialog was dismissed without a file.
  useEffect(() => {
    const onFocus = () => {
      setTimeout(() => {
        if (phase === "working" && !workingName) setPhase("idle");
      }, 350);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [phase, workingName]);

  const onFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) {
      setPhase("idle");
      return;
    }
    void runFile(f);
  };

  const table: BomTable | null = doc && doc.tables.length > 0 ? doc.tables[Math.min(activeTable, doc.tables.length - 1)] : null;

  function editCell(ti: number, ri: number, ci: number, value: string) {
    setDoc((prev) => {
      if (!prev) return prev;
      const t = prev.tables[ti];
      if (!t) return prev;
      const col = t.columns[ci];
      const rows = t.rows.map((r, idx) => {
        if (idx !== ri) return r;
        const cells = r.cells.map((c, k) => (k === ci ? value : c));
        const flags = new Set(r.flags);
        // Re-validate line math as soon as the user fixes a flagged cell.
        if (col && (col.role === "qty" || col.role === "unitPrice" || col.role === "total")) {
          const iQ = t.columns.findIndex((c) => c.role === "qty");
          const iU = t.columns.findIndex((c) => c.role === "unitPrice");
          const iT = t.columns.findIndex((c) => c.role === "total");
          if (iQ >= 0 && iU >= 0 && iT >= 0) {
            const q = parseNum(cells[iQ]);
            const u = parseNum(cells[iU]);
            const total = parseNum(cells[iT]);
            if (q !== null && u !== null && total !== null) {
              const tol = Math.max(0.02, Math.abs(total) * 0.01);
              if (Math.abs(q * u - total) <= tol) flags.delete("mismatch");
              else flags.add("mismatch");
            } else {
              flags.delete("mismatch");
            }
          }
        }
        if (col && col.role === "part" && value.trim()) flags.delete("no-part");
        return { ...r, cells, flags: [...flags] };
      });
      const tables = prev.tables.map((tt, idx) => (idx === ti ? { ...tt, rows } : tt));
      return { ...prev, tables };
    });
  }

  async function download(format: "csv" | "xlsx" | "json") {
    if (!doc) return;
    setExporting(format);
    setNotice(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doc, format }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileToBaseName(doc.fileName)}-bom.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Export failed" });
    } finally {
      setExporting(null);
    }
  }

  function reset() {
    setDoc(null);
    setError(null);
    setNotice(null);
    setPhase("idle");
    setWorkingName("");
  }

  const pct = (n: number) => Math.round(n * 100);
  const confClass = table ? (table.confidence >= 0.8 ? "" : table.confidence >= 0.55 ? "medium" : "low") : "";
  const flagsOnActive = table ? table.rows.filter((r) => r.flags.length > 0).length : 0;

  return (
    <div className="wrap app-shell">
      <div className="app-top">
        <span className="eyebrow">Extractor</span>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {quota && (
            <div className={`quota ${quota.plan === "pro" ? "pro" : ""}`} title="Monthly page credits">
              <span>{quota.plan === "pro" ? "PRO" : "FREE"}</span>
              <div className="quota-bar">
                <i style={{ width: `${Math.min(100, (quota.remaining / Math.max(1, quota.limit)) * 100)}%` }} />
              </div>
              <span>
                {quota.remaining}/{quota.limit} pages left
              </span>
            </div>
          )}
          {quota?.plan !== "pro" && (
            <Link href="/pricing" className="btn btn-ghost btn-sm">
              Get Pro
            </Link>
          )}
        </div>
      </div>

      <div className="app-title-row">
        <div>
          <h1>PDF in. BOM out.</h1>
          <p style={{ margin: "10px 0 0", color: "var(--ink-2)", maxWidth: 620, fontSize: 15.5 }}>
            Drop a supplier spec sheet, quote or packing list. Everything is parsed in memory for this request — the
            file is not stored, and edits you make below are what gets exported.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: "none" }}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {notice && (
        <div className={`alert ${notice.kind === "err" ? "bad" : notice.kind === "info" ? "warn" : ""}`} role="status">
          <span className="ico">{notice.kind === "ok" ? "✓" : notice.kind === "err" ? "×" : "i"}</span>
          <div>
            <p>{notice.text}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="alert bad" role="alert">
          <span className="ico">!</span>
          <div>
            <h3>{error.title}</h3>
            <p>{error.message}</p>
            {error.upgrade && (
              <Link href="/pricing" className="btn btn-accent btn-sm">
                Upgrade to Pro — $19/mo <ArrowRightIcon />
              </Link>
            )}
          </div>
        </div>
      )}

      {phase === "idle" && (
        <>
          <div
            className={`dropzone ${over ? "over" : ""}`}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              onFiles(e.dataTransfer.files);
            }}
            role="button"
            tabIndex={0}
            aria-label="Upload a PDF: drop it here or press Enter to browse"
          >
            <div className="dz-icon">
              <UploadIcon />
            </div>
            <h2>Drop a PDF here, or click to browse</h2>
            <p>
              Text-layer PDFs up to 25 MB. Scanned pages are flagged, not guessed. Password-protected files are
              rejected with a straight answer.
            </p>
            <div className="dz-samples">
              {SAMPLES.map((s) => (
                <button
                  key={s.file}
                  type="button"
                  className="dz-sample"
                  onClick={(e) => {
                    e.stopPropagation();
                    void loadSample(s.file);
                  }}
                >
                  <span>▸ {s.label}</span>
                  <small>{s.note}</small>
                </button>
              ))}
            </div>
          </div>
          {!quota && (
            <p style={{ marginTop: 14, fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--muted)" }}>
              Connecting to your free quota…
            </p>
          )}
        </>
      )}

      {phase === "working" && (
        <div className="progress-card" aria-live="polite">
          <h2>Reading {workingName || "your file"}…</h2>
          <div className="file-meta">usually 1–3 seconds</div>
          <ul className="progress-steps">
            {PROGRESS_STEPS.map((label, i) => (
              <li key={label} className={i < stepIdx ? "done" : i === stepIdx ? "active" : ""}>
                <span className="dot">{i < stepIdx ? "✓" : i + 1}</span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      )}

      {phase === "done" && doc && (
        <div className="result">
          <div className="res-main">
            <div className="filebar">
              <div>
                <div className="fname">{doc.fileName}</div>
                <div className="fmeta">
                  {doc.pageCount} page{doc.pageCount === 1 ? "" : "s"} · {doc.tables.length} table
                  {doc.tables.length === 1 ? "" : "s"} · {doc.itemCount} items · {doc.durationMs} ms
                </div>
              </div>
              <span className="spacer" />
              {doc.engine === "rules+llm" && <span className="chip info">rules + LLM repair</span>}
              {doc.status === "ok" && <span className="chip ok">parsed</span>}
              {doc.status === "partial" && <span className="chip warn">partially parsed</span>}
              {doc.status === "scanned" && <span className="chip warn">scanned · needs OCR</span>}
              {doc.status === "no_tables" && <span className="chip warn">no table found</span>}
              <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
                New file
              </button>
            </div>

            {doc.warnings.length > 0 && (
              <div className="alert warn">
                <span className="ico">!</span>
                <div>
                  <h3>
                    {doc.status === "scanned"
                      ? "This looks like a scan — there is no text to extract"
                      : doc.status === "no_tables"
                        ? "No table structure found in this document"
                        : "Read this before exporting"}
                  </h3>
                  {doc.warnings.map((w) => (
                    <p key={w} style={{ marginTop: 4 }}>
                      {w}
                    </p>
                  ))}
                  {(doc.status === "scanned" || doc.status === "no_tables") && (
                    <p style={{ marginTop: 8 }}>
                      What works: PDFs exported from Excel / Word / ERP systems, digital spec sheets and quotes, or
                      anything where you can select the text in a PDF viewer. For scans, run OCR first or ask the
                      supplier for the original file.
                    </p>
                  )}
                </div>
              </div>
            )}

            {doc.tables.length > 1 && (
              <div className="tabs" role="tablist" aria-label="Extracted tables">
                {doc.tables.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTable === i}
                    className={`tab ${activeTable === i ? "active" : ""}`}
                    onClick={() => setActiveTable(i)}
                  >
                    Table {i + 1}
                    <span style={{ opacity: 0.7 }}>{t.rows.length} rows</span>
                  </button>
                ))}
              </div>
            )}

            {table && (
              <div className="table-card">
                <div className="table-card-head">
                  <div>
                    <h3>{table.title || `Table ${table.index}`}</h3>
                    <div className="sub">
                      Page{table.pages.length > 1 ? "s" : ""} {table.pages.join(", ")} · {table.rows.length} rows ×{" "}
                      {table.columns.length} columns
                      {flagsOnActive > 0 ? ` · ${flagsOnActive} row${flagsOnActive === 1 ? "" : "s"} flagged` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className={`chip ${table.confidence >= 0.8 ? "ok" : table.confidence >= 0.55 ? "warn" : "warn"}`}>
                      confidence {pct(table.confidence)}%
                    </span>
                    <span className="chip">
                      <CheckIcon width={10} height={10} /> {table.columns.length} columns
                    </span>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="bom">
                    <thead>
                      <tr>
                        <th style={{ width: 42 }}>#</th>
                        {table.columns.map((c) => (
                          <th key={c.key} className={c.align === "right" ? "right" : ""}>
                            {c.header}
                            <span className="role">{ROLE_LABEL[c.role] || "value"}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, ri) => {
                        const flagged = row.flags.includes("mismatch") || row.flags.includes("no-part");
                        const merged = row.flags.includes("merged");
                        return (
                          <tr
                            key={ri}
                            className={`${ri % 2 ? "alt" : ""} ${flagged ? "row-flag" : ""} ${merged ? "row-merged" : ""}`}
                          >
                            <td className="rownum" title={row.flags.length ? `flags: ${row.flags.join(", ")}` : undefined}>
                              {flagged ? `!${ri + 1}` : ri + 1}
                            </td>
                            {row.cells.map((cell, ci) => (
                              <td key={ci} className={table.columns[ci].align === "right" ? "right" : ""}>
                                <input
                                  className={`cell ${isTextCol(table, ci) ? "text" : ""} ${table.columns[ci].role === "description" ? "wide" : ""}`}
                                  style={{ textAlign: table.columns[ci].align === "right" ? "right" : "left" }}
                                  value={cell}
                                  spellCheck={false}
                                  aria-label={`Row ${ri + 1}, ${table.columns[ci].header}`}
                                  onChange={(e) => editCell(activeTable, ri, ci, e.target.value)}
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                    {table.summaryRows.length > 0 && (
                      <tfoot>
                        {table.summaryRows.map((sr, si) => (
                          <tr key={si}>
                            <td className="rownum">Σ</td>
                            {table.columns.map((c, ci) => (
                              <td key={c.key} className={`summary ${c.align === "right" ? "right" : ""}`}>
                                {sr.cells[ci] || ""}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tfoot>
                    )}
                  </table>
                </div>
                <div className="table-foot">
                  <span>Click any cell to edit — edits are included in every export.</span>
                  <span>{flagsOnActive > 0 ? "Amber rows need a look · flagged = mismatch or no-part" : "All rows pass · edit any cell before export"}</span>
                </div>
              </div>
            )}
          </div>

          <aside className="side">
            {table && (
              <>
                <div className="side-card">
                  <h3>
                    Confidence <span className="chip">{table.confidenceLabel}</span>
                  </h3>
                  <div className="score-line">
                    <strong>{pct(table.confidence)}%</strong>
                    <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                      weighted score
                    </span>
                  </div>
                  <div className={`meter ${confClass}`}>
                    <i style={{ width: `${pct(table.confidence)}%` }} />
                  </div>
                  <p className="privacy-note">
                    {table.confidence >= 0.8
                      ? "Columns line up cleanly and the checks agree. A quick glance at the totals is enough."
                      : table.confidence >= 0.55
                        ? "Mostly clean. Check the flagged rows and the column headers before you send this on."
                        : "Low confidence — review every row, or try a cleaner export from the supplier."}
                  </p>
                </div>

                <div className="side-card">
                  <h3>Checks</h3>
                  <ul className="checks">
                    {table.checks.map((c) => (
                      <li key={c.id} className={c.status === "pass" ? "" : c.status === "info" ? "info" : "warn"}>
                        <span className="mark">{c.status === "pass" ? "✓" : c.status === "info" ? "i" : "!"}</span>
                        <div>
                          <strong>{c.label}</strong>
                          <span className="detail">{c.detail}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="side-card">
                  <h3>Export</h3>
                  <div className="export-grid">
                    <button type="button" className="btn btn-accent" onClick={() => download("csv")} disabled={exporting !== null}>
                      {exporting === "csv" ? "Building CSV…" : "Download CSV"}
                    </button>
                    <button type="button" className="btn" onClick={() => download("xlsx")} disabled={exporting !== null}>
                      {exporting === "xlsx" ? "Building XLSX…" : "Download Excel (XLSX)"}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => download("json")} disabled={exporting !== null}>
                      {exporting === "json" ? "Building JSON…" : "Download JSON"}
                    </button>
                  </div>
                  <p className="privacy-note" style={{ marginTop: 10 }}>
                    CSV ships with a UTF-8 BOM so Excel opens accents and CJK descriptions correctly. XLSX adds a
                    Summary sheet with every check result.
                  </p>
                </div>
              </>
            )}

            <div className="side-card">
              <h3>Plan</h3>
              {quota ? (
                <p className="privacy-note" style={{ fontSize: 13, color: "var(--ink-2)" }}>
                  {quota.plan === "pro"
                    ? `Pro — ${quota.remaining} of ${quota.limit} pages left this month.`
                    : `Free — ${quota.remaining} of ${quota.limit} pages left this month. One page = one PDF page, charged only after a file is parsed.`}
                </p>
              ) : (
                <p className="privacy-note">Quota loads with the page.</p>
              )}
              {quota?.plan !== "pro" && (
                <Link href="/pricing" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }}>
                  See Pro — $19/mo <ArrowRightIcon />
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function isTextCol(table: BomTable, ci: number): boolean {
  const c = table.columns[ci];
  if (!c) return true;
  return c.type === "text";
}
