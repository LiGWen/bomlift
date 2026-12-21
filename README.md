<p align="center">
  <img src="public/icons/icon-192.png" width="76" alt="BOMLift logo" />
</p>

<h1 align="center">BOMLift</h1>

<p align="center">
  <strong>Drop a supplier PDF. Get a clean, editable BOM table — then export CSV, XLSX or JSON.</strong><br/>
  Built for hardware buyers, sourcing engineers and small manufacturers who still retype BOMs by hand.
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Next.js-15.5-0d1b24?style=flat-square" alt="Next.js 15.5" /></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/TypeScript-strict-0f2a3d?style=flat-square" alt="TypeScript strict" /></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/parsing-rules%20%2B%20pdf.js-c9f24d?style=flat-square&labelColor=0d1b24" alt="rules + pdf.js" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0d1b24?style=flat-square" alt="MIT" /></a>
  <a href="docs/USAGE.md"><img src="https://img.shields.io/badge/README-中文-f2efe6?style=flat-square&labelColor=0d1b24" alt="中文文档" /></a>
</p>

<p align="center">
  <img src="assets/promo.gif" alt="BOMLift promo: drop a supplier PDF, review flagged rows, export CSV, XLSX or JSON" width="100%" />
</p>

<p align="center">
  <sub>▲ Live capture of the shipping UI: 5 bundled sample PDFs — a 2-page ruled BOM, a 3-column borderless RFQ, a EUR right-aligned quote with a broken line, a hardware kit and an image-only scan.</sub>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/PRODUCT.md">产品介绍</a> ·
  <a href="docs/USAGE.md">使用说明</a> ·
  <a href="docs/INSTALL.md">部署 / 安装说明</a> ·
  <a href="docs/ANDROID.md">安卓使用说明</a> ·
  <a href="docs/PRODUCT.md#路线图">Roadmap</a>
</p>

## 宣传视频（83 秒 · 中文配音）

<p align="center">
  <a href="docs/video/bomlift-promo.mp4"><img src="docs/video/poster.jpg" alt="BOMLift 宣传视频：PDFs in. Clean BOM out." width="100%" /></a>
</p>

> 1080p 中文配音版：[`docs/video/bomlift-promo.mp4`](docs/video/bomlift-promo.mp4)（1920×1080 横屏） · [`docs/video/bomlift-promo-vertical.mp4`](docs/video/bomlift-promo-vertical.mp4)（1080×1920 竖屏 · 抖音）
> 分镜脚本、旁白台本与重制方法见 [`docs/video/storyboard.md`](docs/video/storyboard.md)；抖音发布文案见 [`docs/marketing/douyin.md`](docs/marketing/douyin.md)。

---

## What it does

Supplier spec sheets, quotes and datasheets arrive as PDFs — usually borderless, spanning several pages, with repeating headers, localized headers (`Bezeichnung`, `Gesamtpreis`, `Subtotal`), US or EU decimals, and numbers right-aligned against their column edge. BOMLift turns them into something a spreadsheet can swallow:

- **One table per BOM** — multi-page tables with the same header are stitched into a single table (`2 pages → 1 table, 13 rows`), repeated headers dropped.
- **Column roles inferred** — index / part number / manufacturer / description / package / qty / unit price / total; headers in EN, DE, ES, FR and ZH are recognized.
- **Editable in place** — click any cell in the result grid and fix it before exporting; line-math flags are re-evaluated as you type.
- **Automatic checks** — `qty × unit price = total` per row, printed totals reconciled per page, missing part numbers, duplicate parts.
- **Exports** — CSV (UTF-8 with BOM for Excel), XLSX (typed cells, frozen header, autofilter, mismatched rows highlighted on a second sheet), JSON (lossless, for pipelines).
- **Honest about scans** — image-only PDFs are detected (`status: "scanned"`) and reported instead of silently returning empty tables. There is no fake OCR.
- **A caption above the header is kept as the table title** — `Item group: PCB assembly - NX-240` shows up above the grid, not as a junk data row.
- **Optional LLM repair** — when a table's confidence is low, only the raw table text (never the PDF) can be sent to any OpenAI-compatible endpoint; the result is kept only if it validates.
- **Nothing leaves your box** — parsing happens in your own Node process; no third-party API is required.

### Example: one of the bundled samples

`public/samples/nx-240-connector-bom.pdf` — 2 pages, 13 line items, ruled grid, repeated header on page 2, printed subtotal at the bottom of each page, caption row above the header → parsed into one table with confidence **100%**:

| Pos | Part number | Description | Qty | Unit (USD) | Total (USD) |
|---|---|---|---|---|---|
| 1 | NB-CON-2401 | Board-to-board connector, 20 pin | 2 | 1.8500 | 3.70 |
| 2 | NB-CON-2402 | Board-to-board connector, 40 pin | 1 | 2.4200 | 2.42 |
| 3 | NB-CAP-1005 | MLCC 100nF 50V X7R 0402 | 120 | 0.0042 | 0.50 |
| … | | | | | |
| 13 | NB-SH-0020 | EMI shield can, 30x22x3.2mm, nickel silver | 1 | 0.2800 | 0.28 |

Printed subtotals `Total (excl. tax) 10.84` (page 1) and `2.15` (page 2) are recognized as summary rows and reconciled against their own page — not summed into the line items.

And `public/samples/fx-7-relay-quote.pdf` — one-page EUR quote with right-aligned numeric columns and decimal commas; row 3 says `4 × 0,41 = 1,64` but its printed line total is `1,80`, row 4 repeats MPN `TI-ULN2803`, row 5 has no MPN:

```text
header           pass   "No · MPN · Description · Qty · Unit (EUR) · Line total"
line-math        warn   "row 3: 4 × 0.41 = 1.64 vs 1.8"                  → row 3 flagged mismatch
printed-total    pass   "Page 1: 19.04 ✓"  (Total EUR 19,04 matches all 5 rows)
missing-part     warn   "Rows with an empty part-number cell are kept but flagged" → row 5 flagged no-part
duplicate-part   info   "ti-uln2803 ×2"
```

In the UI, flagged rows are tinted and their row number is prefixed with `!` — trust the flag, not the total.

---

## Quick start

```bash
git clone https://github.com/LiGWen/bomlift.git
cd bomlift
npm install
cp .env.example .env.local     # optional — works with zero config
npm run dev                    # http://localhost:3000
```

Open the landing page, click **Open the extractor** (or go to `/app`), drop a PDF or pick one of the sample files, check the flags, export.

Production build:

```bash
npm run build && npm start     # http://localhost:3000
```

Docker:

```bash
docker compose up -d --build   # http://localhost:3000, store persisted in ./data
```

Requirements: Node 20.9+ (22 recommended), ~350 MB RAM. No system Python, LibreOffice or OCR tooling needed at runtime.

More: [docs/INSTALL.md](docs/INSTALL.md) (环境变量、Docker、反向代理、Stripe 配置、故障排查).

---

## How it works

No layout model, no OCR, no cloud. Pure text-layer geometry with `pdfjs-dist`:

```text
PDF bytes
  │  pdfjs-dist legacy build (no canvas / DOMMatrix needed)
  ▼
tokens with (x0, x1, baseline) per page
  │  buildLines: cluster tokens by baseline → Line → Chunk[] (merges glued runs)
  ▼
detect table blocks
  │  rowish lines = lines with ≥2 separated chunks (or numeric tail)
  │  breaks on vertical gaps ≥ max(12pt, 1.85 × median row gap)
  ▼
column model
  │  header row anchors (preferred) → data-cluster fallback
  │  + right-edge anchors for right-aligned numeric columns
  │  + splitPartAtAnchors: un-glue touching tokens ("MSOP-10 2" → "MSOP-10" | "2")
  ▼
rows → role-typed cells → checks → confidence
  │  stitchTables: same header on consecutive pages → one table
  ▼
BomDocument { tables[], checks[], confidence } → grid → CSV / XLSX / JSON
```

Design notes that matter in practice:

| Decision | Why |
|---|---|
| Columns come from the **header row's anchors only** | Using all rows' x-positions created phantom columns and moved sentence fragments between cells. |
| Right-edge anchors for numeric columns | Quotes right-align `1,80` under `Total`; left-anchors alone put it in the wrong column. |
| Token splitting only when an anchor falls **inside** a token | Some PDFs glue `"DO-214AA6"` or `"MSOP-10 2"` into one text run; splitting by glyph-width estimate recovers both cells without touching prose. |
| Header rows are parsed with splitting **disabled** | Otherwise `"Unit (EUR)"` in a header row gets cut into two fake columns. |
| Summary lines are always attached to the block | `"Total (excl. tax) 10.84"` is a two-chunk line; treating it as a break split one table into two. |
| Per-page total reconciliation | A single global sum produces false warnings on 2-page BOMs where each page prints its own subtotal. |

---

## What we borrowed from the open-source ecosystem

Nothing here is novel research — it is a careful assembly of lessons from tools that parse tables out of PDFs:

| Source | Lesson applied |
|---|---|
| **Camelot / Tabula** (lattice vs. stream modes) | Stream mode is the only one that works on real vs. quotes: real BOMs are borderless. Our "rowish line + column anchor" model is a stream-mode table assessor with explicit anchors instead of whitespace buckets. |
| **pdfplumber** (`extract_tables`, `snap_y_tolerance`) | Baseline clustering with a tolerance proportional to line height, and a vertical tolerance derived from the observed row gap rather than a fixed constant. |
| **Docling / Table Transformer** (IBM) | Their "low-confidence → trust the cell geometry, flag the table" behaviour informed our confidence score (header 0.3 + structure 0.3 + alignment 0.2 + cleanliness 0.2) and the `confidenceLabel` thresholds. |
| **pdf.js / pdfjs-dist** | The token layer (`transform`, `width`, `str`) is the only dependency we need from the PDF world; we ship the legacy build so it runs on plain Node with no native canvas. |
| **pdf-to-CSV / quote-parser SaaS repos** | Common failure reports shaped our checks: glued tokens, repeated headers on page 2, subtotal rows inside the table, localized decimal commas, and "scanned PDFs return empty output" (we return an explicit `scanned` status). |
| **Open-source "extract any invoice" projects** | Validation-first LLM fallback: only raw table text is sent, and a model response is discarded unless it preserves column count and ≥ 60% of rows. |

---

## Quality checks

Every parsed table carries a list of checks, shown in the UI sidebar and written to the `Summary` sheet on XLSX export:

| Check | Status values | What it means |
|---|---|---|
| `header` | pass / warn / fail | A row is annotated with recognized column roles (e.g. `part`, `qty`, `unitPrice`). |
| `line-math` | pass / warn | `qty × unitPrice` equals the printed `total` (tolerance `max(0.02, 1%)`); flagged rows get the `mismatch` badge. |
| `printed-total` | pass / warn | Printed subtotal/total lines are reconciled against that page's rows (not the whole document). |
| `missing-part` | pass / warn | Line items without a part number / MPN → `no-part` flag. |
| `duplicate-part` | info | Same part number on more than one row. |
| `llm-repair` | info / warn | Only present when the optional LLM fallback ran. |

In addition, the UI shows a weighted **confidence score** (0–1) per table.

---

## API

All routes run on the Node runtime and are used by the bundled UI. A file store at `.data/store.json` tracks anonymous visitors (cookie `bl_uid`) and their monthly page quota (`FREE_PAGES=10`, `PRO_PAGES=500`).

| Route | What it does |
|---|---|
| `POST /api/parse` | `multipart/form-data` with `file` (PDF, ≤ 25 MB). Returns `{ doc, user, usage }`; `402 quota_exceeded`, `415` for non-PDF, `422` for encrypted/corrupt. |
| `POST /api/export` | JSON `{ doc, format: "csv" \| "xlsx" \| "json" }` → attachment (`<name>-bom.<ext>`). |
| `GET /api/me` | `{ user, usage }` — is the visitor anonymous, what plan, how many pages used this month. |
| `POST /api/checkout` | Creates a Stripe Checkout session for Pro; returns `{ url }` or `{ demo: true }` when Stripe is not configured. |
| `POST /api/redeem` | JSON `{ key }` — upgrades the current visitor with a key from `BOMLIFT_PRO_KEYS`. |
| `POST /api/webhook/stripe` | `checkout.session.completed`, `customer.subscription.deleted/updated/paused`. |
| `GET /api/health` | `{ ok, service, time, features: { llmFallback, stripe } }`. |

```bash
# parse and export a sample, from the shell
curl -s -X POST http://localhost:3000/api/parse -c jar.txt \
     -F file=@public/samples/fx-7-relay-quote.pdf > out.json
node -e 'const j=require("./out.json");console.log(j.doc.tables[0].checks)'
curl -s -X POST http://localhost:3000/api/export -b jar.txt \
     -H 'content-type: application/json' \
     -d "$(node -e 'console.log(JSON.stringify({doc:require("./out.json").doc,format:"csv"}))')" \
     -o quote-bom.csv
```

---

## Configuration

Everything is optional; see `.env.example`.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Canonical origin for SEO tags, sitemap, Stripe redirect URLs. |
| `BOMLIFT_DATA_FILE` | `.data/store.json` | Where the JSON usage/quota store lives. |
| `BOMLIFT_FREE_PAGES` / `BOMLIFT_PRO_PAGES` | `10` / `500` | Monthly page quotas. |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_ID` | unset | Enables real Checkout. Without them the Upgrade button explains it's a demo. |
| `STRIPE_WEBHOOK_SECRET` | unset | Verifies webhook signatures. |
| `BOMLIFT_PRO_KEYS` | unset | Comma-separated manual license keys for `/api/redeem`. |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | unset | OpenAI-compatible fallback for low-confidence tables. Leave unset to stay fully local. |

---

## Deployment

- **Vercel** — push the repo, set env vars, done. Note that the JSON file store is ephemeral on serverless; point `BOMLIFT_DATA_FILE` at a persistent path or attach a volume (Docker/Kubernetes) for quotas to survive.
- **Docker / Compose** — `docker compose up -d --build`; standalone Next output, `HEALTHCHECK` on `/api/health`, volume at `./data:/app/.data`.
- **Any Node host** — `npm ci && npm run build && npm start` behind your reverse proxy (Nginx/Caddy).
- **PWA** — the app ships a manifest, icons and a service worker (`public/sw.js`): installable from the browser, network-first pages, cache-first static assets, `/api/*` never cached, and it only registers in production builds.

中文部署步骤、Nginx 示例与常见问题见 [docs/INSTALL.md](docs/INSTALL.md)；手机与安卓端用法见 [docs/ANDROID.md](docs/ANDROID.md)。

---

## Project layout

```text
app/                 Next.js App Router pages + API routes
  page.tsx             landing (hero, checks board, use cases, pricing, FAQ, JSON-LD)
  app/page.tsx         the extractor workspace shell
  use-cases/[slug]/    4 pSEO pages from lib/usecases.ts
  pricing/, privacy/, not-found.tsx, sitemap.ts, robots.ts
  api/                 parse, export, me, checkout, redeem, webhook/stripe, health
components/          Workspace.tsx (the whole editor), PricingCards, SiteNav, SiteFooter, Icons, Logo, PwaRegister
lib/
  parser.ts            the table reconstruction engine (~950 lines)
  export.ts            csv / xlsx (exceljs) / json
  store.ts, session.ts quota + anonymous cookie identity (atomic JSON writes)
  llm.ts               optional validated repair fallback
  usecases.ts          pSEO content
  types.ts             BomDocument, BomTable, BomRow, BomCheck, ...
public/
  samples/             5 bundled PDFs used in the UI and tests
  sw.js, manifest.webmanifest, icons/, og.png
scripts/
  video/frames.html    promo frames as HTML/CSS (wide + tall layouts)
  make-frames.sh       headless Chrome → docs/video/frames*/
  make-voice.sh        edge-tts narration → docs/video/audio/
  make-video.sh        ffmpeg → docs/video/bomlift-promo*.mp4
  make_samples.py      generates the sample PDFs with ReportLab
  make_assets.py       icons + OG image (Pillow)
  shots.mjs            Playwright screenshots of the live app
  make_promo.py        builds assets/promo.gif from the screenshots + frames
tests/
  run.ts               7 parser assertions (tsx)
  smoke.mjs            end-to-end HTTP test against a running server
docs/                PRODUCT.md, USAGE.md, INSTALL.md, ANDROID.md (中文)
```

## Tests

```bash
npm test          # parser assertions on the bundled fixtures (no server needed)
npm run smoke     # e2e: parse all 5 samples, CSV/XLSX/JSON export, quota 402, 415 on non-PDF
npm run verify    # npm test && next build
```

`npm run shots` and `npm run promo` regenerate the screenshots and the GIF in `assets/` (Playwright with system Chrome; `npm run samples` regenerates the PDFs with Python + ReportLab).

## Known limitations

- **No OCR.** Scanned / image-only PDFs are reported as `status: "scanned"`, not parsed. That is a deliberate scope line.
- **Text-layer PDFs only**, and tables whose header row is recognisable. Key-value datasheets without a tabular header fall back to data-cluster anchors and are scored lower.
- **Merged header cells** (two-level headers like `Price / Unit | Total`) are flattened as printed; check the role mapping on those.
- Multi-line wrapped cells inside a row that look like separate rows can be split — the UI lets you edit cells before export, and `continued` single-cell lines are merged into the previous row automatically.
- The JSON store is single-process; for multi-instance deployments replace `lib/store.ts` with a real database (the interface is five functions).
- Tests are deterministic fixtures, not a large benchmark corpus; a 30-file real-world benchmark is on the roadmap.

## Roadmap

- [ ] Real OCR path (Tesseract / PaddleOCR worker) behind a feature flag for scans
- [ ] Multi-level (merged) header support
- [ ] Saved column mappings per supplier
- [ ] Side-by-side quote comparison (same BOM, different suppliers)
- [ ] CLI: `bomlift extract quote.pdf --format xlsx`

## 中文速览

- **BOMLift 是什么**：把供应商的 PDF 报价单 / 规格书 / BOM 自动还原成可编辑表格，导出 **CSV / XLSX / JSON**。面向硬件采购、SQE、小工厂、外贸跟单。
- **怎么做**：不依赖云服务、不做 OCR；用 `pdf.js` 读取文本层坐标，规则化地重建行与列（表头锚点 + 右对齐数值列 + 粘连词切分），多页同表头自动拼接，逐行校验 `数量 × 单价 = 小计` 并核对每页印刷合计。
- **怎么用**：`npm install && npm run dev` → 打开 `/app` → 拖入 PDF 或选内置样例 → 表格里直接改单元格 → 导出。5 个内置样例覆盖：跨页无框线 BOM、右对齐欧元报价（含一行算错）、图片扫描件。
- **文档**：[产品介绍](docs/PRODUCT.md) · [使用说明](docs/USAGE.md) · [安装部署](docs/INSTALL.md) · [安卓说明](docs/ANDROID.md)
- **宣传视频**：上方 GIF 源文件为 `assets/promo.gif`（`scripts/make_promo.py`）；另有 83 秒中文配音版 `docs/video/bomlift-promo.mp4`（横屏）与 `bomlift-promo-vertical.mp4`（竖屏 · 抖音），由 `scripts/make-frames.sh` + `make-voice.sh` + `make-video.sh` 从真实截图与旁白合成；抖音发布文案见 `docs/marketing/douyin.md`。

## License

[MIT](LICENSE) © 2026 LiGWen
