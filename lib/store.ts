import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type Plan = "free" | "pro";

export interface UserRecord {
  id: string;
  email?: string;
  plan: Plan;
  pagesUsed: number;
  /** YYYY-MM (UTC) the usage counter belongs to */
  period: string;
  createdAt: string;
  stripeCustomerId?: string;
}

export interface UserView {
  id: string;
  plan: Plan;
  email?: string;
  used: number;
  limit: number;
  remaining: number;
  period: string;
}

interface DB {
  users: Record<string, UserRecord>;
}

/**
 * Tiny JSON-file store so a single VPS / container can run BOMLift with zero
 * infrastructure. Swap these five functions for Postgres/Supabase when you
 * need multi-instance deployments — the interface stays the same.
 */
const DATA_FILE =
  process.env.BOMLIFT_DATA_FILE || path.join(process.cwd(), ".data", "store.json");

export const FREE_PAGES = Number(process.env.BOMLIFT_FREE_PAGES || 10);
export const PRO_PAGES = Number(process.env.BOMLIFT_PRO_PAGES || 500);

function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}

function limitFor(plan: Plan): number {
  return plan === "pro" ? PRO_PAGES : FREE_PAGES;
}

async function readDb(): Promise<DB> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.users) return parsed as DB;
    return { users: {} };
  } catch {
    return { users: {} };
  }
}

async function writeDb(db: DB): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

function normalize(u: UserRecord): UserRecord {
  const period = currentPeriod();
  if (u.period !== period) {
    return { ...u, period, pagesUsed: 0 };
  }
  return u;
}

export function toView(u: UserRecord): UserView {
  const limit = limitFor(u.plan);
  return {
    id: u.id,
    plan: u.plan,
    email: u.email,
    used: u.pagesUsed,
    limit,
    remaining: Math.max(0, limit - u.pagesUsed),
    period: u.period,
  };
}

export async function getOrCreateUser(id: string): Promise<UserRecord> {
  const db = await readDb();
  const existing = db.users[id];
  if (existing) {
    const norm = normalize(existing);
    if (norm !== existing) {
      db.users[id] = norm;
      await writeDb(db);
    }
    return norm;
  }
  const fresh: UserRecord = {
    id,
    plan: "free",
    pagesUsed: 0,
    period: currentPeriod(),
    createdAt: new Date().toISOString(),
  };
  db.users[id] = fresh;
  await writeDb(db);
  return fresh;
}

export async function getUser(id: string): Promise<UserRecord | null> {
  const db = await readDb();
  const u = db.users[id];
  return u ? normalize(u) : null;
}

export async function consumePages(id: string, pages: number): Promise<UserRecord> {
  const user = await getOrCreateUser(id);
  const db = await readDb();
  const updated: UserRecord = { ...user, pagesUsed: user.pagesUsed + pages };
  db.users[id] = updated;
  await writeDb(db);
  return updated;
}

export async function setPlan(
  id: string | undefined,
  plan: Plan,
  patch: Partial<Pick<UserRecord, "email" | "stripeCustomerId">> = {},
): Promise<UserRecord | null> {
  const db = await readDb();
  let key = id;
  if (!key && patch.stripeCustomerId) {
    key = Object.values(db.users).find((u) => u.stripeCustomerId === patch.stripeCustomerId)?.id;
  }
  if (!key) return null;
  const existing = db.users[key] ? normalize(db.users[key]) : null;
  const next: UserRecord = existing
    ? { ...existing, ...patch, plan }
    : { id: key, plan, pagesUsed: 0, period: currentPeriod(), createdAt: new Date().toISOString(), ...patch };
  db.users[key] = next;
  await writeDb(db);
  return next;
}

export async function setPlanByCustomer(customerId: string, plan: Plan): Promise<UserRecord | null> {
  const db = await readDb();
  const entry = Object.values(db.users).find((u) => u.stripeCustomerId === customerId);
  if (!entry) return null;
  entry.plan = plan;
  await writeDb(db);
  return entry;
}

/** License keys let you sell Pro manually (invoices, DMs) before Stripe is live. */
export function licenseKeys(): string[] {
  return (process.env.BOMLIFT_PRO_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

export function newId(): string {
  return crypto.randomBytes(12).toString("hex");
}
