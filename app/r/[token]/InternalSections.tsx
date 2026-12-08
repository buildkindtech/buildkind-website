// Aaron-only blocks for the site detail page (internal=true): which data sources exist, and site health.
// Never rendered on a client's own link.
import type { Health, PsiResult, SourceStatus } from "../_lib/types";

const SOURCE_LABEL: Record<string, string> = {
  analytics: "Website visits (GA4)",
  search: "Google search (Search Console)",
  health: "Site health checks",
  rankings: "Weekly Google rank check",
};

export function statusTone(status: string): string {
  if (status === "connected") return "bg-emerald-50 text-emerald-900 border-emerald-200";
  if (status === "error") return "bg-red-50 text-red-900 border-red-200";
  if (status === "partial") return "bg-amber-50 text-amber-950 border-amber-200";
  return "bg-gray-100 text-gray-800 border-gray-200";
}

function Block({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 sm:mt-12">
      <h2 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-[28px]">{title}</h2>
      {intro && <p className="mt-2 max-w-3xl text-lg leading-8 text-gray-600">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const card = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7";

export function SourcesSection({ sources, notes }: { sources: Record<string, SourceStatus>; notes: string[] }) {
  return (
    <Block title="Data sources" intro="What we can read for this site today. For anything missing: why, what unlocks it, and who approves.">
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {Object.entries(sources).map(([k, v]) => (
          <li key={k} className={`${card} !p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold text-gray-950">{SOURCE_LABEL[k] ?? k}</span>
              <span className={`rounded-full border px-3 py-0.5 text-sm font-semibold ${statusTone(v.status)}`}>{v.status}</span>
            </div>
            {v.status === "connected" ? (
              v.property && <p className="mt-2 break-words text-base text-gray-600">{v.property}</p>
            ) : (
              <dl className="mt-2 space-y-1 text-base leading-7 text-gray-700">
                {v.reason && (
                  <div>
                    <dt className="inline font-semibold">Why: </dt>
                    <dd className="inline break-words">{v.reason}</dd>
                  </div>
                )}
                {v.unlock && (
                  <div>
                    <dt className="inline font-semibold">Unlock: </dt>
                    <dd className="inline">{v.unlock}</dd>
                  </div>
                )}
                {v.approver && (
                  <div>
                    <dt className="inline font-semibold">Approves: </dt>
                    <dd className="inline">{v.approver}</dd>
                  </div>
                )}
              </dl>
            )}
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <ul className="mt-3 space-y-1 text-base text-gray-600">
          {notes.map((x) => (
            <li key={x}>Note: {x}</li>
          ))}
        </ul>
      )}
    </Block>
  );
}

export function scoreTone(v: number | null | undefined): string {
  if (v === null || v === undefined) return "text-gray-500";
  return v >= 90 ? "text-emerald-800" : v >= 50 ? "text-amber-800" : "text-red-800";
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-t border-gray-100 py-2.5 first:border-t-0 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-base font-semibold text-gray-700 sm:w-48">{label}</dt>
      <dd className="min-w-0 break-words text-base text-gray-900">{children}</dd>
    </div>
  );
}

function Bad({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-red-800">{children}</span>;
}

function Psi({ label, r }: { label: string; r?: PsiResult }) {
  if (!r) return null;
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 p-4">
      <div className="text-lg font-semibold text-gray-950">{label}</div>
      {!r.ok ? (
        <p className="mt-1 break-words text-base text-red-800">Failed: {r.error}</p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(r.scores ?? {}).map(([k, v]) => (
              <div key={k}>
                <div className={`text-3xl font-bold tabular-nums ${scoreTone(v)}`}>{v ?? "—"}</div>
                <div className="text-sm capitalize text-gray-600">{k.replace("-", " ")}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-base text-gray-700">
            Lab: LCP {r.lab?.lcp ?? "—"} · CLS {r.lab?.cls ?? "—"} · TBT {r.lab?.tbt ?? "—"} · FCP {r.lab?.fcp ?? "—"}
          </p>
          <p className="mt-1 text-base text-gray-700">
            {r.field
              ? `Real visitors (${r.field.origin_fallback ? "whole domain" : "this page"}): ${r.field.overall ?? "—"} · LCP ${r.field.lcp_ms ?? "—"} ms · INP ${r.field.inp_ms ?? "—"} ms · CLS ${r.field.cls ?? "—"}`
              : `Real-visitor data: ${r.field_note ?? "not available"}`}
          </p>
        </>
      )}
    </div>
  );
}

const days = (d?: number) => (d === undefined ? "" : `${d} days left`);

export function HealthSection({ h }: { h: Health }) {
  const home = h.http.home;
  const seo = h.seo;
  const psiWhen = h.psi?.mobile?.fetched ?? h.psi?.desktop?.fetched;
  const src = h.psi?.mobile?.source === "lighthouse-local" ? "Lighthouse run on Aaron’s Mac (PageSpeed API quota was used up)" : "PageSpeed Insights API";
  return (
    <Block title="Site health" intro={`Checked ${new Date(h.checked_at).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} CT from Aaron’s Mac.`}>
      <div className={card}>
        <dl>
          <Row label="Home page">
            {home.status === 200 ? `HTTP 200 in ${home.ms} ms` : <Bad>{home.status ? `HTTP ${home.status}` : home.error ?? "no response"}</Bad>}
            {home.final_url && home.final_url !== home.url && <span className="text-gray-600"> → {home.final_url}</span>}
            {!h.http.https && home.status && <> · <Bad>not on HTTPS</Bad></>}
          </Row>
          {h.http.pages.map((pg) => (
            <Row key={pg.url} label={new URL(pg.url).pathname}>
              {pg.status === 200 ? `HTTP 200 in ${pg.ms} ms` : <Bad>{pg.status ? `HTTP ${pg.status}` : pg.error}</Bad>}
            </Row>
          ))}
          <Row label="SSL certificate">
            {h.tls.ok ? (
              <span className={h.tls.days_left !== undefined && h.tls.days_left < 14 ? "font-semibold text-red-800" : ""}>
                expires {h.tls.expires} ({days(h.tls.days_left)}) · {h.tls.issuer}
              </span>
            ) : (
              <Bad>{h.tls.error}</Bad>
            )}
          </Row>
          <Row label="Domain registration">
            {h.domain_reg.ok ? (
              <span className={h.domain_reg.days_left !== undefined && h.domain_reg.days_left < 45 ? "font-semibold text-red-800" : ""}>
                {h.domain_reg.domain} expires {h.domain_reg.expires} ({days(h.domain_reg.days_left)}){h.domain_reg.registrar ? ` · ${h.domain_reg.registrar}` : ""}
              </span>
            ) : (
              <span className="text-gray-600">not available: {h.domain_reg.error}</span>
            )}
          </Row>
          <Row label="GA4 tag on page">
            {h.ga4.ok ? (
              h.ga4.ga4_ids?.length || h.ga4.gtm_ids?.length ? (
                `${[...(h.ga4.ga4_ids ?? []), ...(h.ga4.gtm_ids ?? [])].join(", ")} (in ${h.ga4.found_in})`
              ) : (
                <Bad>none found</Bad>
              )
            ) : (
              <span className="text-gray-600">{h.ga4.error}</span>
            )}
          </Row>
          <Row label="Broken links (home)">
            {h.links.ok ? (
              h.links.broken?.length ? (
                <ul>
                  {h.links.broken.map((b) => (
                    <li key={b.url} className="break-all">
                      <Bad>{b.status ?? "error"}</Bad> {b.url}
                    </li>
                  ))}
                </ul>
              ) : (
                `none (${h.links.checked} internal links checked)`
              )
            ) : (
              <span className="text-gray-600">{h.links.error}</span>
            )}
          </Row>
          <Row label="Last updated hint">
            {h.freshness.ok
              ? [h.freshness.sitemap_newest_lastmod && `sitemap lastmod ${h.freshness.sitemap_newest_lastmod}`, h.freshness.last_modified_header && `server says ${h.freshness.last_modified_header}`]
                  .filter(Boolean)
                  .join(" · ") || "no hint published"
              : <span className="text-gray-600">{h.freshness.error}</span>}
          </Row>
        </dl>
      </div>

      {seo.ok && (
        <div className={`${card} mt-4`}>
          <h3 className="text-xl font-bold text-gray-950">SEO basics (home page)</h3>
          <dl className="mt-2">
            <Row label="Title">{seo.title || <Bad>missing</Bad>}</Row>
            <Row label="Meta description">{seo.description || <Bad>missing</Bad>}</Row>
            <Row label="H1">{seo.h1_count ? `${seo.h1_count}: ${seo.h1?.join(" | ")}` : <Bad>none</Bad>}</Row>
            <Row label="Canonical">{seo.canonical || <Bad>missing</Bad>}</Row>
            <Row label="Indexing">{seo.noindex ? <Bad>noindex — hidden from Google</Bad> : seo.robots_blocks_all ? <Bad>robots.txt blocks all</Bad> : "allowed"}</Row>
            <Row label="robots.txt / sitemap">
              {seo.robots_txt ? "robots.txt ok" : <Bad>no robots.txt</Bad>} ·{" "}
              {seo.sitemap ? `sitemap ok (${seo.sitemap_entries ?? "?"} entries)` : <Bad>no sitemap</Bad>}
            </Row>
            <Row label="Link previews (OG)">{seo.og_title && seo.og_image ? "title + image" : <Bad>{seo.og_title ? "no image" : seo.og_image ? "no title" : "missing"}</Bad>}</Row>
          </dl>
          {seo.issues && seo.issues.length > 0 && (
            <p className="mt-3 text-base text-gray-700">
              <span className="font-semibold">To fix:</span> {seo.issues.join("; ")}.
            </p>
          )}
        </div>
      )}

      <div className={`${card} mt-4`}>
        <h3 className="text-xl font-bold text-gray-950">Speed scores</h3>
        {h.psi ? (
          <>
            <p className="mt-1 text-base text-gray-600">
              {src}
              {psiWhen ? `, ${new Date(psiWhen).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
              {h.psi_stale ? " — older than a week" : ""}. Scores move a few points run to run.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Psi label="Phone" r={h.psi.mobile} />
              <Psi label="Computer" r={h.psi.desktop} />
            </div>
          </>
        ) : (
          <p className="mt-1 text-base text-gray-600">Not run yet (runs weekly).</p>
        )}
      </div>
    </Block>
  );
}
