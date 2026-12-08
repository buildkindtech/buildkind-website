import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { get } from "@vercel/blob";
import { unstable_cache } from "next/cache";
import type { Overview, Snapshot } from "./types";

/**
 * Report links: /r/<token>.
 *
 * Source of truth is the private Vercel Blob store (bk-client-reports), read server-side with
 * REPORTS_READ_WRITE_TOKEN:
 *   reports/links.json   [{hash: sha256(token) hex, slug, created, revoked, label}]  (no raw tokens)
 *   reports/<slug>.json  snapshot written by mission-control/jobs/client-reports/collect.py --upload
 * Links are managed with mission-control/jobs/client-reports/links.py (create / list / revoke).
 *
 *   reports/all-sites.json  Aaron-only overview (one row per site). A link whose slug is "all-sites"
 *                           opens it, and also opens every site's detail at /r/<token>/s/<slug>.
 * Dev fallback (only when REPORTS_DATA_DIR is set AND the store is unreachable): tokens from
 * REPORT_TOKENS (`token:slug,...`) and snapshots from <REPORTS_DATA_DIR>/<slug>.json.
 * Unknown, malformed or revoked tokens -> null -> 404. Blob URLs never reach the client.
 */

const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/; // must match links.py
const SLUG_RE = /^[a-z0-9-]+$/;

type Link = { hash: string; slug: string; created: string; revoked: boolean; label?: string };

class StoreUnavailable extends Error {}

async function readBlobJson<T>(pathname: string): Promise<T | null> {
  const token = process.env.REPORTS_READ_WRITE_TOKEN;
  if (!token) throw new StoreUnavailable("REPORTS_READ_WRITE_TOKEN is not set");
  let res;
  try {
    res = await get(pathname, { access: "private", token });
  } catch (err) {
    throw new StoreUnavailable((err as Error).message);
  }
  if (!res) return null; // not found
  if (res.statusCode !== 200) throw new StoreUnavailable(`unexpected status ${res.statusCode}`);
  return JSON.parse(await new Response(res.stream).text()) as T;
}

// Short server-side caches. Errors are not cached, so a store outage retries on the next request.
const cachedLinks = unstable_cache(() => readBlobJson<Link[]>("reports/links.json"), ["reports-links"], {
  revalidate: 60,
});
const cachedSnapshot = unstable_cache(
  (slug: string) => readBlobJson<Snapshot>(`reports/${slug}.json`),
  ["reports-snapshot"],
  { revalidate: 300 },
);

/** Link slug that opens Aaron's all-sites overview instead of a single client's report. */
export const OVERVIEW_SLUG = "all-sites";

const cachedOverview = unstable_cache(() => readBlobJson<Overview>("reports/all-sites.json"), ["reports-overview"], {
  revalidate: 300,
});

function devFallbackEnabled(): boolean {
  return Boolean(process.env.REPORTS_DATA_DIR);
}

function devSlugForToken(token: string): string | null {
  for (const pair of (process.env.REPORT_TOKENS ?? "").split(",")) {
    const [t, slug] = pair.trim().split(":");
    if (t && t === token && slug && SLUG_RE.test(slug)) return slug;
  }
  return null;
}

async function devSnapshot(slug: string): Promise<Snapshot | null> {
  try {
    const file = path.join(process.env.REPORTS_DATA_DIR as string, `${slug}.json`);
    return JSON.parse(await readFile(file, "utf8")) as Snapshot;
  } catch (err) {
    console.error(`[reports] dev fallback could not read ${slug}:`, (err as Error).message);
    return null;
  }
}

export async function slugForToken(token: string): Promise<string | null> {
  if (!TOKEN_RE.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  try {
    const links = (await cachedLinks()) ?? [];
    const link = links.find((l) => l.hash === hash && !l.revoked);
    return link && SLUG_RE.test(link.slug) ? link.slug : null;
  } catch (err) {
    console.error("[reports] link registry unavailable:", (err as Error).message);
    return devFallbackEnabled() ? devSlugForToken(token) : null;
  }
}

export async function loadSnapshot(slug: string): Promise<Snapshot | null> {
  if (!SLUG_RE.test(slug)) return null;
  let data: Snapshot | null;
  try {
    data = await cachedSnapshot(slug);
  } catch (err) {
    console.error(`[reports] snapshot store unavailable for ${slug}:`, (err as Error).message);
    data = devFallbackEnabled() ? await devSnapshot(slug) : null;
  }
  return data && data.schema === 1 && data.client?.slug === slug ? data : null;
}

export async function loadOverview(): Promise<Overview | null> {
  let data: Overview | null;
  try {
    data = await cachedOverview();
  } catch (err) {
    console.error("[reports] overview store unavailable:", (err as Error).message);
    data = devFallbackEnabled() ? ((await devSnapshot(OVERVIEW_SLUG)) as unknown as Overview | null) : null;
  }
  return data && data.schema === 1 && data.kind === "all-sites" ? data : null;
}
