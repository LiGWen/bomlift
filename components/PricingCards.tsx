"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckIcon } from "./Icons";

const FREE = [
  "10 pages per month",
  "Ruled & borderless tables",
  "Multi-page BOM stitching",
  "All checks and inline editing",
  "CSV and JSON export",
];

const PRO = [
  "500 pages per month",
  "Everything in Free",
  "Styled XLSX with Summary sheet",
  "LLM fallback for messy pages (when enabled)",
  "License keys for offline sales",
];

type Msg = { kind: "ok" | "err" | "info"; text: string } | null;

export default function PricingCards({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState<"pro" | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [key, setKey] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  async function checkout() {
    setBusy("pro");
    setMsg(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      if (data.demo) {
        setMsg({ kind: "info", text: data.message });
      } else {
        setMsg({ kind: "err", text: data.message || "Could not start checkout." });
      }
    } catch {
      setMsg({ kind: "err", text: "Network error while starting checkout." });
    } finally {
      setBusy(null);
    }
  }

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    setRedeeming(true);
    setMsg(null);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: key.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMsg({ kind: "ok", text: "Pro unlocked on this browser. Open the extractor and upload a BOM." });
        setKey("");
      } else {
        setMsg({ kind: "err", text: data.message || "That key did not work." });
      }
    } catch {
      setMsg({ kind: "err", text: "Network error while redeeming the key." });
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <div>
      <div className="price-grid">
        <div className="price">
          <h3>Free</h3>
          <div className="amount">
            $0 <small>/ forever</small>
          </div>
          <p className="blurb">For trying BOMLift on real supplier quotes before you commit.</p>
          <ul>
            {FREE.map((f) => (
              <li key={f}>
                <CheckIcon /> {f}
              </li>
            ))}
          </ul>
          <Link href="/app" className="btn btn-ghost">
            Open the extractor
          </Link>
        </div>

        <div className="price pro">
          <span className="float-tag tag">For daily quoting</span>
          <h3>Pro</h3>
          <div className="amount">
            $19 <small>/ month</small>
          </div>
          <p className="blurb">For buyers and quoting teams who process supplier PDFs every week.</p>
          <ul>
            {PRO.map((f) => (
              <li key={f}>
                <CheckIcon /> {f}
              </li>
            ))}
          </ul>
          <button className="btn" onClick={checkout} disabled={busy !== null}>
            {busy === "pro" ? "Opening Stripe…" : "Upgrade with Stripe"}
          </button>
        </div>
      </div>

      {msg && (
        <p className={`form-msg ${msg.kind === "err" ? "err" : msg.kind === "ok" ? "ok" : ""}`} role="status">
          {msg.text}
        </p>
      )}

      {!compact && (
        <div className="redeem">
          <h3>Already have a license key?</h3>
          <p>
            Keys are handed out with manual invoices and beta invites. They unlock Pro on the browser you redeem them
            in.
          </p>
          <form className="redeem-form" onSubmit={redeem}>
            <input
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="BOMLIFT-XXXX-XXXX"
              aria-label="License key"
              autoComplete="off"
              spellCheck={false}
            />
            <button className="btn btn-ghost" type="submit" disabled={redeeming || !key.trim()}>
              {redeeming ? "Checking…" : "Redeem"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
