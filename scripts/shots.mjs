/**
 * Captures product screenshots with Playwright for the README and promo video.
 * Requires the dev/prod server on BASE_URL (default http://127.0.0.1:3000).
 * Usage: node scripts/shots.mjs
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = join(process.cwd(), "assets", "screens");
mkdirSync(OUT, { recursive: true });

// Prefer a system Chrome/Edge when Playwright's own browser download is unavailable.
const localBrowser = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
const browser = await chromium.launch(localBrowser ? { executablePath: localBrowser } : {});

async function shot(name, path, { ready, viewport = { width: 1440, height: 900 }, fullPage = false, delay = 700, action } = {}) {
  // Fresh context = fresh anonymous quota cookie, so every capture starts clean.
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5, colorScheme: "light" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  if (ready) await page.waitForSelector(ready, { timeout: 30000 });
  if (action) await action(page);
  await page.waitForTimeout(delay);
  await page.screenshot({ path: join(OUT, name), fullPage });
  console.log("saved", name);
  await ctx.close();
}

await shot("landing-hero.png", "/", { ready: ".stage", delay: 900 });
await shot("app-idle.png", "/app", { ready: ".quota", delay: 900 });
await shot("app-result-nx.png", "/app?sample=nx-240-connector-bom.pdf", { ready: ".table-card", delay: 900 });
await shot("app-result-fx.png", "/app?sample=fx-7-relay-quote.pdf", { ready: ".table-card", delay: 900, fullPage: false });
await shot("app-result-fx-full.png", "/app?sample=fx-7-relay-quote.pdf", { ready: ".table-card", delay: 900, fullPage: true });
await shot("app-scanned.png", "/app?sample=hx-12-scanned.pdf", { ready: ".alert.warn", delay: 900 });
await shot("pricing.png", "/pricing", { ready: ".price-grid", delay: 700 });
await shot("usecase.png", "/use-cases/bom-pdf-to-excel", { ready: ".prose-page", delay: 500, fullPage: true });
await shot("landing-full.png", "/", { ready: ".stage", delay: 900, fullPage: true });

await browser.close();
