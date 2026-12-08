// Aaron-only overview of every client website (reports/all-sites.json). One row per site;
// each row links to /r/<token>/s/<slug> for that site's detail.
import Image from "next/image";
import type { Overview, OverviewRow } from "../_lib/types";
import { scoreTone } from "./InternalSections";

const TIERS: { key: string; title: string; intro: string }[] = [
  { key: "marketing", title: "Marketing clients", intro: "Sites we market every month." },
  { key: "basic-built", title: "Basic — sites we built or manage", intro: "We can add tags and fix issues here (deploy approval)." },
  { key: "basic-shop-owned", title: "Basic — shop-owned sites", intro: "POS clients. The website belongs to the shop; we need the owner for access." },
];

const LEVEL: Record<string, { dot: string; text: string; label: string }> = {
  bad: { dot: "bg-red-600", text: "text-red-800", label: "Needs attention" },
  warn: { dot: "bg-amber-500", text: "text-amber-900", label: "Warning" },
  pending: { dot: "bg-gray-400", text: "text-gray-700", label: "Pending" },
  info: { dot: "bg-sky-500", text: "text-gray-700", label: "Missing data" },
  ok: { dot: "bg-emerald-600", text: "text-emerald-800", label: "OK" },
};

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toLocaleString("en-US"));

function Delta({ cur, prev }: { cur: number | null; prev: number | null }) {
  if (cur === null || prev === null) return null;
  if (cur === prev) return <span className="text-sm text-gray-500"> (=)</span>;
  return <span className={`text-sm ${cur > prev ? "text-emerald-800" : "text-red-800"}`}> ({cur > prev ? "▲" : "▼"}{Math.abs(cur - prev)})</span>;
}

function Expiry({ d, warnAt }: { d: number | null; warnAt: number }) {
  if (d === null) return <span className="text-gray-500">—</span>;
  return <span className={d < warnAt ? "font-semibold text-red-800" : "text-gray-900"}>{d}d</span>;
}

function Status({ r }: { r: OverviewRow }) {
  if (!r.site) return <span className="text-gray-600">no domain</span>;
  if (r.http_status === 200) return <span className="text-gray-900">200 · {r.response_ms} ms</span>;
  return <span className="font-semibold text-red-800">{r.http_status ?? "down"}</span>;
}

function Speed({ v, stale }: { v: number | null; stale: boolean }) {
  return <span className={`font-semibold tabular-nums ${scoreTone(v)}`}>{v ?? "—"}{stale && v !== null ? "*" : ""}</span>;
}

function Search({ r }: { r: OverviewRow }) {
  if (r.search_clicks_28 === null) return <span className="text-gray-500">—</span>;
  return (
    <span className="tabular-nums">
      {n(r.search_clicks_28)} / {n(r.search_impressions_28)}
      {r.search_position_28 !== null && <span className="block text-sm text-gray-600">avg spot {r.search_position_28}</span>}
    </span>
  );
}

function Issue({ r }: { r: OverviewRow }) {
  const l = LEVEL[r.top_issue_level] ?? LEVEL.ok;
  return (
    <span className="flex items-start gap-2">
      <span aria-hidden className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${l.dot}`} />
      <span className={`min-w-0 break-words ${l.text}`}>
        <span className="sr-only">{l.label}: </span>
        {r.top_issue ?? "No issues found"}
        {r.warnings.length > 1 && <span className="text-gray-500"> +{r.warnings.length - 1} more</span>}
      </span>
    </span>
  );
}

function SiteTable({ rows, token }: { rows: OverviewRow[]; token: string }) {
  return (
    <>
      {/* wide screens */}
      <div className="hidden overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm lg:block">
        <table className="w-full table-fixed text-left text-base">
          <thead className="bg-gray-50 text-sm text-gray-600">
            <tr>
              <th className="w-[19%] px-4 py-3 font-semibold">Site</th>
              <th className="w-[10%] px-2 py-3 font-semibold">Status</th>
              <th className="w-[9%] px-2 py-3 font-semibold">Speed phone / PC</th>
              <th className="w-[8%] px-2 py-3 font-semibold">SSL / domain</th>
              <th className="w-[10%] px-2 py-3 font-semibold">Visits 7d / 28d</th>
              <th className="w-[11%] px-2 py-3 font-semibold">Search 28d clicks / shown</th>
              <th className="px-4 py-3 font-semibold">Top issue</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-t border-gray-100 align-top">
                <td className="px-4 py-3">
                  <a href={`/r/${token}/s/${r.slug}`} className="font-semibold text-gray-950 underline decoration-amber-600 underline-offset-4 hover:text-amber-800">
                    {r.name}
                  </a>
                  <span className="block truncate text-sm text-gray-600">{r.site ?? "domain unknown"}{r.ledger_status && r.ledger_status !== "active" ? ` · ${r.ledger_status}` : ""}</span>
                </td>
                <td className="px-2 py-3"><Status r={r} /></td>
                <td className="px-2 py-3"><Speed v={r.speed_mobile} stale={r.speed_stale} /> / <Speed v={r.speed_desktop} stale={r.speed_stale} /></td>
                <td className="px-2 py-3"><Expiry d={r.ssl_days_left} warnAt={14} /> / <Expiry d={r.domain_days_left} warnAt={45} /></td>
                <td className="px-2 py-3 tabular-nums">
                  {r.visits_7 === null ? <span className="text-gray-500">—</span> : <>{n(r.visits_7)}<Delta cur={r.visits_7} prev={r.visits_7_prev} /> / {n(r.visits_28)}</>}
                </td>
                <td className="px-2 py-3"><Search r={r} /></td>
                <td className="px-4 py-3"><Issue r={r} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* phones / tablets */}
      <ul className="space-y-3 lg:hidden">
        {rows.map((r) => (
          <li key={r.slug}>
            <a href={`/r/${token}/s/${r.slug}`} className="block rounded-2xl border border-gray-200 bg-white p-4 shadow-sm active:bg-gray-50">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-lg font-semibold text-gray-950">{r.name}</span>
                <span className="shrink-0 text-sm"><Status r={r} /></span>
              </div>
              <div className="truncate text-sm text-gray-600">{r.site ?? "domain unknown"}{r.ledger_status && r.ledger_status !== "active" ? ` · ${r.ledger_status}` : ""}</div>
              <div className="mt-2 text-base"><Issue r={r} /></div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-base sm:grid-cols-4">
                <div><dt className="text-sm text-gray-600">Speed phone / PC</dt><dd><Speed v={r.speed_mobile} stale={r.speed_stale} /> / <Speed v={r.speed_desktop} stale={r.speed_stale} /></dd></div>
                <div><dt className="text-sm text-gray-600">SSL / domain</dt><dd><Expiry d={r.ssl_days_left} warnAt={14} /> / <Expiry d={r.domain_days_left} warnAt={45} /></dd></div>
                <div><dt className="text-sm text-gray-600">Visits 7d / 28d</dt><dd className="tabular-nums">{r.visits_7 === null ? "—" : `${n(r.visits_7)} / ${n(r.visits_28)}`}</dd></div>
                <div><dt className="text-sm text-gray-600">Search clicks / shown</dt><dd><Search r={r} /></dd></div>
              </dl>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function OverviewView({ ov, token }: { ov: Overview; token: string }) {
  const s = ov.summary;
  const tiles: [string, number, string?][] = [
    ["Sites", s.sites],
    ["Live (HTTP 200)", s.live_ok],
    ["Visits data connected", s.analytics_connected],
    ["Search data connected", s.search_connected],
    ["Need attention", s.serious_issues, s.serious_issues ? "text-red-800" : undefined],
    ["Warnings", s.warnings, s.warnings ? "text-amber-800" : undefined],
    ["Domain unknown", s.pending_domain],
  ];
  return (
    <div className="min-h-screen bg-[#faf7f1] text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Image src="/assets/buildkind-logo.svg" alt="BuildKind Tech" width={440} height={96} className="h-9 w-auto sm:h-11" unoptimized />
          <span className="text-right text-sm font-semibold uppercase tracking-[0.14em] text-amber-800">Internal</span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-gray-950 sm:text-5xl">All client websites</h1>
        <p className="mt-3 text-lg leading-8 text-gray-700">
          Updated {new Date(ov.generated_at).toLocaleString("en-US", { timeZone: ov.timezone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} CT.
          Tap a site for its full detail, including what data is missing and what unlocks it.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {tiles.map(([label, v, tone]) => (
            <div key={label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <dd className={`text-3xl font-bold tabular-nums ${tone ?? "text-gray-950"}`}>{v}</dd>
              <dt className="mt-1 text-base text-gray-700">{label}</dt>
            </div>
          ))}
        </dl>

        {TIERS.map((t) => {
          const rows = ov.rows.filter((r) => r.tier === t.key);
          if (!rows.length) return null;
          return (
            <section key={t.key} className="mt-10 sm:mt-12">
              <h2 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-[28px]">
                {t.title} <span className="text-lg font-normal text-gray-500">({rows.length})</span>
              </h2>
              <p className="mt-1 text-lg text-gray-600">{t.intro}</p>
              <div className="mt-4">
                <SiteTable rows={rows} token={token} />
              </div>
            </section>
          );
        })}

        <footer className="mt-12 rounded-2xl border border-gray-200 bg-white p-5 text-base leading-7 text-gray-700 sm:p-7">
          <p>
            Speed = Lighthouse performance score 0-100 (90+ good, under 50 slow); * means the score is over a week old. SSL / domain = days until the
            certificate / registration expires. Visits come from GA4 (▲▼ vs the 7 days before), search from Search Console. “—” means that source is
            not connected; the site detail page says why.
          </p>
          <p className="mt-4 text-sm text-gray-500">BuildKind Tech · Internal — this link opens every client’s data. Do not share.</p>
        </footer>
      </main>
    </div>
  );
}
