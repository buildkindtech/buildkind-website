import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Snapshot } from "./types";

/**
 * Token -> client slug for /r/<token> report links.
 *
 * Tokens are NOT committed (this repo is public). They come from the server-only env var
 * REPORT_TOKENS, formatted as comma-separated `token:slug` pairs, e.g.
 *   REPORT_TOKENS="mp-2f9c...:martyandpats"
 * Put it in .env.local for dev (gitignored). Unknown or missing tokens -> 404.
 */
function tokenMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of (process.env.REPORT_TOKENS ?? "").split(",")) {
    const [token, slug] = pair.trim().split(":");
    // Tokens must be long and random; slugs are plain names so they can't escape the data dir.
    if (token && slug && token.length >= 20 && /^[a-z0-9-]+$/.test(slug)) map.set(token, slug);
  }
  return map;
}

export function slugForToken(token: string): string | null {
  return tokenMap().get(token) ?? null;
}

/**
 * Loads the snapshot JSON for a client.
 *
 * Dev: reads <REPORTS_DATA_DIR>/<slug>.json (written by mission-control/jobs/client-reports/collect.py).
 * TODO(prod storage): production cannot read the Mac's filesystem. Before deploying, pick where
 * snapshots live (e.g. Vercel Blob, a DB row, or a private bucket the collector uploads to) and
 * replace this function. Until then, prod returns null -> 404.
 */
export async function loadSnapshot(slug: string): Promise<Snapshot | null> {
  const dir = process.env.REPORTS_DATA_DIR;
  if (!dir) return null;
  try {
    const data = JSON.parse(await readFile(path.join(dir, `${slug}.json`), "utf8")) as Snapshot;
    return data.schema === 1 && data.client?.slug === slug ? data : null;
  } catch (err) {
    console.error(`[reports] could not load snapshot for ${slug}:`, (err as Error).message);
    return null;
  }
}
