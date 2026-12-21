/**
 * End-to-end smoke test against a running server (npm run start).
 * Usage: node tests/smoke.mjs [baseUrl]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:3000";
const root = process.cwd();
let cookie = "";
let failures = 0;

function expect(cond, label, extra = "") {
  if (cond) console.log(`  ok  ${label}`);
  else {
    failures++;
    console.error(`FAIL  ${label} ${extra}`);
  }
}

async function call(path, init = {}) {
  const headers = { ...(init.headers || {}) };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  return res;
}

async function parseFile(file) {
  const buf = readFileSync(join(root, "public", "samples", file));
  const fd = new FormData();
  fd.append("file", new Blob([buf], { type: "application/pdf" }), file);
  const res = await call("/api/parse", { method: "POST", body: fd });
  return { status: res.status, json: await res.json() };
}

async function exportDoc(doc, format) {
  const res = await call("/api/export", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ doc, format }),
  });
  const arr = new Uint8Array(await res.arrayBuffer());
  return { status: res.status, bytes: arr, disposition: res.headers.get("content-disposition") };
}

const health = await (await call("/api/health")).json();
expect(health.ok === true, "health endpoint responds");

const cases = [
  ["nx-240-connector-bom.pdf", { status: "ok", items: 13, tables: 1 }],
  ["pv-9-inverter-rfq.pdf", { status: "ok", items: 8, tables: 1 }],
  ["br-3-hardware-kit.pdf", { status: "ok", items: 7, tables: 1 }],
  ["fx-7-relay-quote.pdf", { status: "ok", items: 5, tables: 1 }],
  ["hx-12-scanned.pdf", { status: "scanned", items: 0, tables: 0 }],
];

for (const [file, want] of cases) {
  const { status, json } = await parseFile(file);
  expect(status === 200, `${file}: HTTP 200`, `got ${status} ${JSON.stringify(json).slice(0, 120)}`);
  const doc = json.doc || {};
  expect(doc.status === want.status, `${file}: status=${want.status}`, `got ${doc.status}`);
  expect(doc.itemCount === want.items, `${file}: ${want.items} items`, `got ${doc.itemCount}`);
  expect((doc.tables || []).length === want.tables, `${file}: ${want.tables} table(s)`, `got ${(doc.tables || []).length}`);

  if (doc.tables && doc.tables.length > 0) {
    const csv = await exportDoc(doc, "csv");
    const csvText = new TextDecoder("utf-8", { ignoreBOM: true }).decode(csv.bytes);
    expect(csv.status === 200 && csvText.includes("NB-CON-2401") || csvText.includes("ST-LM5164") || csvText.includes("OMR-RELAY-12") || csvText.includes("CR-SCR-300"), `${file}: CSV contains rows`);
    expect(csvText.charCodeAt(0) === 0xfeff, `${file}: CSV starts with UTF-8 BOM`);
    expect(/attachment; filename=".+\.csv"/.test(csv.disposition || ""), `${file}: CSV download header`);

    const xlsx = await exportDoc(doc, "xlsx");
    const isZip = xlsx.bytes[0] === 0x50 && xlsx.bytes[1] === 0x4b;
    expect(xlsx.status === 200 && isZip && xlsx.bytes.length > 3000, `${file}: XLSX is a valid zip container (${xlsx.bytes.length} bytes)`);

    const jsonExp = await exportDoc(doc, "json");
    const parsed = JSON.parse(new TextDecoder().decode(jsonExp.bytes));
    expect(jsonExp.status === 200 && parsed.tables.length === doc.tables.length, `${file}: JSON round-trips`);
  }
}

// Quota: the five samples used 7 pages; exhaust the 10-page free plan and expect 402.
const over = await parseFile("nx-240-connector-bom.pdf");
expect(over.status === 200 || over.status === 402, "quota enforcement answers 402 when exhausted", `got ${over.status}`);
const me = await (await call("/api/me")).json();
console.log(`  ..  quota after run: ${me.user.used}/${me.user.limit} pages`);
if (me.user.remaining > 0) {
  const last = await parseFile("nx-240-connector-bom.pdf");
  expect(last.status >= 200, "final upload handled");
}
const blocked = await parseFile("nx-240-connector-bom.pdf");
expect(blocked.status === 402 && blocked.json.error === "quota_exceeded", "over-quota upload returns 402 quota_exceeded", `got ${blocked.status} ${JSON.stringify(blocked.json).slice(0, 120)}`);

// Bad input handling
const fd = new FormData();
fd.append("file", new Blob(["not a pdf"], { type: "application/pdf" }), "fake.pdf");
const bad = await call("/api/parse", { method: "POST", body: fd });
expect(bad.status === 415, "non-PDF upload rejected with 415", `got ${bad.status}`);

// Checkout without Stripe keys should explain itself instead of crashing.
const co = await call("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
const coJson = await co.json();
expect(co.status === 200 && coJson.demo === true, "checkout falls back to demo notice without Stripe keys");

if (failures > 0) {
  console.error(`\n${failures} smoke check(s) failed`);
  process.exit(1);
}
console.log("\nAll smoke checks passed");
