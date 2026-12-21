import { cookies } from "next/headers";
import { newId } from "./store";

export const UID_COOKIE = "bl_uid";

/** Reads the anonymous visitor id from cookies (does not create one). */
export async function readUid(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(UID_COOKIE)?.value ?? null;
}

/** Creates an id for Set-Cookie on a response when the visitor has none yet. */
export function issueUid(): string {
  return newId();
}

export const COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
