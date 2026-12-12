"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Period, RankChange, Rankings, Snapshot, Social, SocialPost } from "../_lib/types";
import { HealthSection, SourcesSection } from "./InternalSections";

const BAR = "#b45309"; // amber-700: one series, one color (4.9:1 on white)
const PERIOD_KEYS = ["7", "28", "90"] as const;
type PeriodKey = (typeof PERIOD_KEYS)[number];
const PERIOD_LABEL: Record<PeriodKey, string> = { "7": "7 days", "28": "4 weeks", "90": "3 months" };

const CHANNEL_NAMES: Record<string, string> = {
  "Organic Search": "Google and other search engines",
  Direct: "Typed the address or used a saved link",
  Referral: "Links on other websites",
  "Organic Social": "Social media",
  "AI Assistant": "AI assistants like ChatGPT",
  "Paid Search": "Search ads",
  "Paid Social": "Social media ads",
  Email: "Email",
  Unassigned: "Source unknown",
};

// ---------------------------------------------------------------- formatting
const day = (iso: string) => new Date(`${iso}T12:00:00`);
const fmtDay = (iso: string) => day(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtDayLong = (iso: string) =>
  day(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtRange = (a: string, b: string) => `${fmtDay(a)} – ${fmtDay(b)}`;
const n = (v: number) => v.toLocaleString("en-US");

type Tone = "up" | "down" | "flat" | "none";

/** Same wording rules as the weekly email (martyandpats-report.py delta()). */
function change(cur: number, prev: number): { text: string; tone: Tone } {
  if (cur === prev) return { text: "no change", tone: "flat" };
  if (Math.max(cur, prev) < 10) return cur > prev ? { text: `up ${cur - prev}`, tone: "up" } : { text: `down ${prev - cur}`, tone: "down" };
  if (prev === 0) return { text: "new", tone: "none" };
  // From a tiny base a percentage reads oddly ("up 1900%"); say it plainly instead.
  if (prev < 10) return cur > prev ? { text: `up from ${prev}`, tone: "up" } : { text: `down from ${prev}`, tone: "down" };
  const p = Math.round(((cur - prev) / prev) * 100);
  if (p === 0) return { text: "no change", tone: "flat" };
  return p > 0 ? { text: `up ${p}%`, tone: "up" } : { text: `down ${-p}%`, tone: "down" };
}

function pageName(pathOrUrl: string) {
  const p = pathOrUrl.replace(/^https?:\/\/[^/]+/, "") || "/";
  if (p === "/") return "Home page";
  if (p === "/join") return "Email list sign-up page";
  const words = p.replace(/^\/|\/$/g, "").split(/[/-]/).filter(Boolean).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
const pagePath = (pathOrUrl: string) => pathOrUrl.replace(/^https?:\/\/[^/]+/, "") || "/";

// ---------------------------------------------------------------- pieces
function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 sm:mt-12">
      <h2 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-[28px]">{title}</h2>
      {intro && <p className="mt-2 max-w-3xl text-lg leading-8 text-gray-600">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7 ${className}`}>{children}</div>;
}

function Tile({ label, value, prev, compare, note }: { label: string; value: string | number; prev?: number; compare: boolean; note?: string }) {
  const cur = typeof value === "number" ? value : NaN;
  const c = compare && prev !== undefined && !Number.isNaN(cur) ? change(cur, prev) : null;
  const color = c?.tone === "up" ? "text-emerald-800" : c?.tone === "down" ? "text-red-800" : "text-gray-600";
  const arrow = c?.tone === "up" ? "▲ " : c?.tone === "down" ? "▼ " : "";
  return (
    <div className="rounded-2xl border border-gray-200 border-t-4 border-t-amber-600 bg-white p-4 shadow-sm sm:p-5">
      <div className="text-[34px] font-bold sm:text-[40px] leading-none tracking-tight text-gray-950">{typeof value === "number" ? n(value) : value}</div>
      <div className="mt-3 text-[17px] font-semibold leading-snug text-gray-900 sm:text-lg">{label}</div>
      {c ? (
        <div className={`mt-1 text-base ${color}`}>
          {arrow}
          {c.text} <span className="text-gray-600">(before: {n(prev!)})</span>
        </div>
      ) : (
        note && <div className="mt-1 text-base text-gray-600">{note}</div>
      )}
    </div>
  );
}

type Bucket = { label: string; title: string; value: number };

function buckets(snap: Snapshot, p: Period, key: PeriodKey): Bucket[] {
  if (!p.analytics) return [];
  const { start, end } = p.analytics.current;
  const rows = snap.daily.analytics.filter((d) => d.date >= start && d.date <= end);
  if (key !== "90") return rows.map((d) => ({ label: fmtDay(d.date), title: fmtDayLong(d.date), value: d.visits }));
  // 3 months: weekly totals, counted back from the last day so the newest week is a full 7 days.
  const out: Bucket[] = [];
  for (let i = rows.length; i > 0; i -= 7) {
    const chunk = rows.slice(Math.max(0, i - 7), i);
    const a = chunk[0].date, b = chunk[chunk.length - 1].date;
    out.unshift({
      label: fmtDay(a),
      title: `${fmtRange(a, b)}${chunk.length < 7 ? ` (${chunk.length} days)` : ""}`,
      value: chunk.reduce((s, d) => s + d.visits, 0),
    });
  }
  return out;
}

function VisitsChart({ data, unit }: { data: Bucket[]; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  // Draw at the real container width so text stays a readable 14px on phones.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 500 ? 220 : 260, pl = 36, pr = 22, pb = 34, pt = 16;
  const max = Math.max(10, ...data.map((d) => d.value));
  const step = max <= 20 ? 5 : max <= 50 ? 10 : max <= 100 ? 25 : max <= 250 ? 50 : 100;
  const top = Math.ceil(max / step) * step;
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / top);
  const gw = (W - pl - pr) / data.length;
  const bw = Math.max(3, Math.min(36, gw - 3));
  const every = Math.ceil(data.length / Math.max(2, Math.floor((W - pl - pr) / 70)));
  const shown = active ?? data.length - 1;
  return (
    <div ref={box}>
      <p className="mb-3 min-h-[28px] text-lg text-gray-800" aria-live="polite">
        <span className="font-semibold">{data[shown]?.title}:</span> {n(data[shown]?.value ?? 0)} visits
        {active === null && <span className="text-gray-600"> (most recent {unit})</span>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label={`Website visits per ${unit}`} onMouseLeave={() => setActive(null)}>
        {[0, top / 2, top].map((t) => (
          <g key={t}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="#e5e7eb" strokeWidth={1} />
            <text x={pl - 8} y={y(t) + 5} fontSize={14} fill="#6b7280" textAnchor="end">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pl + i * gw + (gw - bw) / 2;
          const h = Math.max(0, y(0) - y(d.value));
          const r = Math.min(4, bw / 2, h);
          return (
            <g key={d.title} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} style={{ cursor: "pointer" }}>
              <rect x={pl + i * gw} y={pt} width={gw} height={H - pt - pb} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${x},${y(0)} V${y(d.value) + r} Q${x},${y(d.value)} ${x + r},${y(d.value)} H${x + bw - r} Q${x + bw},${y(d.value)} ${x + bw},${y(d.value) + r} V${y(0)} Z`}
                  fill={BAR}
                  opacity={shown === i ? 1 : 0.6}
                />
              )}
              <title>{`${d.title}: ${d.value} visits`}</title>
              {(i % every === (data.length - 1) % every) && (
                <text x={pl + i * gw + gw / 2} y={H - 10} fontSize={14} fill="#6b7280" textAnchor="middle">{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="mt-3 text-base text-gray-700">
        <summary className="cursor-pointer font-semibold text-amber-800">Show these numbers as a list</summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
          {data.map((d) => (
            <li key={d.title} className="flex justify-between border-b border-gray-100 py-1">
              <span>{d.title}</span>
              <span className="font-semibold tabular-nums">{d.value}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function SourceBars({ channels, total }: { channels: Record<string, number>; total: number }) {
  const rows = Object.entries(channels).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ul className="space-y-4">
      {rows.map(([ch, v]) => (
        <li key={ch}>
          <div className="flex items-baseline justify-between gap-4 text-lg">
            <span className="text-gray-900">{CHANNEL_NAMES[ch] ?? ch}</span>
            <span className="shrink-0 font-semibold tabular-nums text-gray-950">
              {n(v)} <span className="font-normal text-gray-600">({total ? Math.round((v / total) * 100) : 0}%)</span>
            </span>
          </div>
          <div className="mt-1.5 h-3 rounded-full bg-gray-100">
            <div className="h-3 rounded-full" style={{ width: `${(v / max) * 100}%`, background: BAR }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- Google rankings (weekly check)
function RankCell({ rank, checked, delta, miss }: { rank: number | null; checked: boolean; delta: RankChange; miss: string }) {
  if (!checked) return <span className="text-gray-500" title="Not checked this time">—</span>;
  const move =
    typeof delta === "number" && delta !== 0 ? (
      <span className={`ml-1.5 whitespace-nowrap text-base font-semibold ${delta > 0 ? "text-emerald-800" : "text-red-800"}`}>
        {delta > 0 ? `▲ ${delta}` : `▼ ${-delta}`}
        <span className="sr-only">{delta > 0 ? " places up" : " places down"}</span>
      </span>
    ) : delta === "new" ? (
      <span className="ml-1.5 whitespace-nowrap text-base font-semibold text-emerald-800">▲ new</span>
    ) : null;
  if (rank === null)
    return (
      <span className="text-base leading-6 text-gray-600">
        {miss}
        {delta === "lost" && <span className="block font-semibold text-red-800">▼ was listed before</span>}
      </span>
    );
  return (
    <span className="whitespace-nowrap">
      <span className="text-lg font-bold tabular-nums text-gray-950">#{rank}</span>
      {move}
    </span>
  );
}

const RANK_COLS = [
  { key: "google", label: "Google", short: "Google", miss: "Not in top 10" },
  { key: "map_pack", label: "Map box on Google", short: "Map box", miss: "Not shown" },
  { key: "maps", label: "Google Maps", short: "Google Maps", miss: "Not in top 20" },
] as const;

function RankingsSection({ r }: { r: Rankings }) {
  const city = (r.location ?? "").split(",")[0];
  const sc = r.search_console;
  const seen = sc ? sc.tracked.filter((t) => t.impressions > 0).length : 0;
  const cell = (k: Rankings["keywords"][number], c: (typeof RANK_COLS)[number]) => (
    <RankCell rank={k[c.key]} checked={k[`${c.key}_checked`]} delta={k[`${c.key}_change`]} miss={c.miss} />
  );
  return (
    <Section
      title="Google rankings"
      intro={`Where your business shows up when someone${city ? ` in ${city}` : ""} searches these words on Google. #1 is the very top. “Map box” is the small map with 3 businesses near the top of Google.`}
    >
      <p className="-mt-1 mb-4 text-base text-gray-600">
        Checked {fmtDayLong(r.checked)}
        {r.previous_checked ? `. Arrows show the change since ${fmtDay(r.previous_checked)}.` : ". Arrows will show changes after next week’s check."}
      </p>
      <Card className="!p-0 overflow-hidden">
        {/* wide screens: one table */}
        <table className="hidden w-full text-left text-lg md:table">
          <thead className="bg-gray-50 text-base text-gray-600">
            <tr>
              <th className="px-6 py-3 font-semibold">Search</th>
              {RANK_COLS.map((c) => (
                <th key={c.key} className="px-4 py-3 font-semibold">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.keywords.map((k) => (
              <tr key={k.keyword} className="border-t border-gray-100 align-top">
                <td className="px-6 py-3 text-gray-950">“{k.keyword}”</td>
                {RANK_COLS.map((c) => (
                  <td key={c.key} className="px-4 py-3">{cell(k, c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {/* phones: one block per search */}
        <ul className="md:hidden">
          {r.keywords.map((k) => (
            <li key={k.keyword} className="border-t border-gray-100 px-4 py-4 first:border-t-0">
              <div className="text-lg font-semibold text-gray-950">“{k.keyword}”</div>
              <dl className="mt-2 grid grid-cols-3 gap-2">
                {RANK_COLS.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-sm leading-5 text-gray-600">{c.short}</dt>
                    <dd className="mt-0.5">{cell(k, c)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </Card>
      <p className="mt-4 text-base leading-7 text-gray-600">
        We check once a week from a computer{city ? ` in ${city}` : ""}. Results on a phone, or for someone standing right next to your shop, can be a little different.
      </p>

      {sc && sc.top_queries.length > 0 && (
        <div className="mt-8">
          <h3 className="text-xl font-bold text-gray-950">What people actually searched</h3>
          <p className="mt-2 max-w-3xl text-lg leading-8 text-gray-600">
            Google’s own list of the searches where you showed up most, {fmtRange(sc.start, sc.end)}. “Average spot” is your usual place in the results.
            {seen > 0 && ` ${seen} of the ${sc.tracked.length} searches above appeared in this data.`}
          </p>
          <Card className="mt-4 !p-0 overflow-hidden">
            <table className="w-full table-fixed text-left text-lg">
              <thead className="bg-gray-50 text-base text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-6">Search</th>
                  <th className="w-[5.5rem] px-2 py-3 text-right font-semibold sm:w-36">Times shown</th>
                  <th className="w-[5.5rem] px-4 py-3 text-right font-semibold sm:w-36 sm:px-6">Average spot</th>
                </tr>
              </thead>
              <tbody>
                {sc.top_queries.map((q) => (
                  <tr key={q.query} className="border-t border-gray-100">
                    <td className="break-words px-4 py-3 text-gray-950 sm:px-6">“{q.query}”</td>
                    <td className="px-2 py-3 text-right tabular-nums">{n(q.impressions)}</td>
                    <td className="px-4 py-3 text-right tabular-nums sm:px-6">{Math.round(q.avg_position)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- Instagram and Facebook
const num = (v: number | null | undefined) => (typeof v === "number" ? n(v) : "—");
const POST_TYPE: Record<string, string> = { feed: "Post", reels: "Reel", reel: "Reel", photo: "Photo", story: "Story", post: "Post" };

function PostList({ posts, facebook }: { posts: SocialPost[]; facebook?: boolean }) {
  // Facebook reports 0 views for reels and new photos through its data feed even when people saw them; show "—" instead of a wrong 0.
  const v = (x: number | null) => (facebook && !x ? null : x);
  if (posts.length === 0) return <p className="p-6 text-lg text-gray-600">No posts in the last 14 days.</p>;
  return (
    <ul>
      {posts.map((p) => (
        <li key={`${p.date}-${p.url}`} className="flex items-start gap-4 border-t border-gray-100 px-4 py-3 first:border-t-0 sm:px-6">
          <span className="min-w-0 flex-1">
            <span className="block text-base text-gray-600">
              {fmtDayLong(p.date)} · {POST_TYPE[p.type] ?? p.type}
            </span>
            {p.url ? (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="block text-lg text-gray-950 underline decoration-gray-300 underline-offset-4 hover:decoration-amber-700">
                {p.title || "Untitled post"}…
              </a>
            ) : (
              <span className="block text-lg text-gray-950">{p.title || "Untitled post"}…</span>
            )}
          </span>
          <span className="shrink-0 text-right text-lg font-semibold tabular-nums">
            {num(v(p.views))} <span className="block text-base font-normal text-gray-600">views</span>
          </span>
          <span className="hidden w-24 shrink-0 text-right text-lg tabular-nums sm:block">
            {num(v(p.reach))} <span className="block text-base text-gray-600">people</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function SocialSection({ s }: { s: Social }) {
  const ig = s.instagram, fb = s.facebook;
  const span = ig?.last_28 ?? fb?.last_28;
  const at = new Date(s.captured_at);
  return (
    <Section
      title="Instagram and Facebook"
      intro={`Your page numbers straight from Instagram and Facebook${span ? `, for ${fmtRange(span.start, span.end)}` : ""}. “People reached” counts each person once; “views” counts every time something was seen.`}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {ig && <Tile label="Instagram followers" value={num(ig.followers)} compare={false} />}
        {ig && <Tile label="Instagram views" value={num(ig.last_28.views)} compare={false} note="posts, reels and stories" />}
        {ig && <Tile label="Instagram people reached" value={num(ig.last_28.reach)} compare={false} />}
        {ig && <Tile label="Instagram profile visits" value={num(ig.last_28.profile_visits)} compare={false} note={ig.last_28.link_taps != null ? `${n(ig.last_28.link_taps)} tapped your website link` : undefined} />}
        {fb && <Tile label="Facebook followers" value={num(fb.followers)} compare={false} />}
        {fb && <Tile label="Facebook views" value={num(fb.last_28.views)} compare={false} />}
        {fb && <Tile label="Facebook people reached" value={num(fb.last_28.reach)} compare={false} />}
        {fb && <Tile label="Facebook page visits" value={num(fb.last_28.page_visits)} compare={false} />}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ig && (
          <div>
            <h3 className="text-xl font-bold text-gray-950">Recent Instagram posts</h3>
            <Card className="mt-3 !p-0 overflow-hidden">
              <PostList posts={ig.posts} />
            </Card>
          </div>
        )}
        {fb && (
          <div>
            <h3 className="text-xl font-bold text-gray-950">Recent Facebook posts</h3>
            <Card className="mt-3 !p-0 overflow-hidden">
              <PostList posts={fb.posts} facebook />
            </Card>
          </div>
        )}
      </div>
      <p className="mt-4 text-base leading-7 text-gray-600">
        Posts from the last 14 days, with numbers so far. Facebook does not share view counts for reels and some new photos through its data feed, so
        those show “—”. Last read{" "}
        {at.toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.
      </p>
    </Section>
  );
}

// ---------------------------------------------------------------- page
/**
 * internal = Aaron's view from the all-sites overview: adds data sources (what is missing and why) and site health,
 * and hides empty client-facing sections. A client's own link renders with internal=false, as before.
 */
export default function ReportView({ snap, internal = false, backHref }: { snap: Snapshot; internal?: boolean; backHref?: string }) {
  const [key, setKey] = useState<PeriodKey>("28");
  const hasPeriods = PERIOD_KEYS.some((k) => snap.periods[k]);
  const p: Period = snap.periods[key] ?? { days: Number(key) };
  const a = p.analytics;
  const cur = a?.current.totals, prev = a?.previous.totals;
  const cmp = !!a?.previous.complete;
  const s = p.search;
  const range = a ? a.current : s?.current;
  const prevRange = a ? a.previous : s?.previous;
  // Compare only when search data covers the whole earlier window, not just a few days of it.
  const searchFirstDay = snap.daily.search.find((d) => d.impressions > 0)?.date;
  const sCmp = !!s && !!searchFirstDay && searchFirstDay <= s.previous.start;
  const firstDay = snap.data_through.analytics_first_day;
  const noCompare = `Not enough history to compare${firstDay ? ` (tracking began ${fmtDay(firstDay)})` : ""}`;
  const eventTiles = Object.entries(snap.definitions.events ?? {});
  const done = snap.actions.items.filter((x) => x.status.toLowerCase() === "done");
  const next = snap.actions.items.filter((x) => x.status.toLowerCase() !== "done");
  const generated = new Date(snap.generated_at);

  return (
    <div className="min-h-screen bg-[#faf7f1] text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Image src="/assets/buildkind-logo.svg" alt="BuildKind Tech" width={440} height={96} className="h-9 w-auto sm:h-11" unoptimized />
          <span className="text-right text-sm font-semibold uppercase tracking-[0.14em] text-amber-800">{internal ? "Site detail · internal" : "Website report"}</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        {backHref && (
          <a href={backHref} className="mb-5 inline-flex min-h-[44px] items-center text-lg font-semibold text-amber-800 hover:underline">
            ← All client websites
          </a>
        )}
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-gray-950 sm:text-5xl">{snap.client.name}</h1>
        <p className="mt-3 text-xl leading-8 text-gray-700">
          {internal
            ? `${snap.client.site ?? "Website address not known yet"}${snap.client.group ? ` · ${snap.client.group}` : ""} · ${snap.client.tier}${snap.client.ledger_status ? ` · ${snap.client.ledger_status}` : ""}`
            : `How ${snap.client.site} is doing — who visited, how they found you, and what we are working on.`}
        </p>

        {internal && snap.sources && <SourcesSection sources={snap.sources} notes={snap.notes ?? []} />}
        {internal && snap.health && <HealthSection h={snap.health} />}

        {hasPeriods && range && prevRange && (<>
        {/* period toggle */}
        <div className="sticky top-0 z-10 -mx-5 mt-8 bg-[#faf7f1]/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
          <div role="tablist" aria-label="Time period" className="grid grid-cols-3 gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm sm:inline-grid sm:w-auto">
            {PERIOD_KEYS.map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={k === key}
                onClick={() => setKey(k)}
                className={`min-h-[52px] rounded-xl px-3 text-lg font-semibold transition sm:px-6 ${k === key ? "bg-gray-950 text-white" : "text-gray-700 hover:bg-gray-100"}`}
              >
                {PERIOD_LABEL[k]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-base text-gray-600">
            {fmtRange(range.start, range.end)}
            {cmp || (!a && sCmp) ? `, compared with the ${key === "7" ? "week" : key === "28" ? "4 weeks" : "3 months"} before (${fmtRange(prevRange.start, prevRange.end)})` : ""}.
          </p>
        </div>

        <Section title="The headline numbers">
          {((a && !cmp) || (s && !sCmp)) && (
            <p className="-mt-1 mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base leading-7 text-amber-950">
              {a && !cmp ? `${noCompare}, so ${s && !sCmp ? "these" : "the website"} numbers are shown without a before-and-after.` : "Google search numbers don’t go back far enough to compare yet."}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {a && cur && prev && (
              <>
                <Tile label="Website visits" value={cur.visits} prev={prev.visits} compare={cmp} />
                <Tile label="People who visited" value={cur.people} prev={prev.people} compare={cmp} />
                <Tile label="Visits from Google search" value={cur.visits_from_search} prev={prev.visits_from_search} compare={cmp} />
                {eventTiles.map(([ev, label]) => (
                  <Tile key={ev} label={label} value={cur.events[ev] ?? 0} prev={prev.events[ev] ?? 0} compare={cmp} />
                ))}
              </>
            )}
            {s && (
              <>
                <Tile label="Times you showed up on Google" value={s.current.totals.impressions} prev={s.previous.totals.impressions} compare={sCmp} />
                <Tile label="Clicks from Google to your site" value={s.current.totals.clicks} prev={s.previous.totals.clicks} compare={sCmp} />
              </>
            )}
          </div>
          {s && (
            <p className="mt-4 text-base leading-7 text-gray-600">
              Google numbers cover {fmtRange(s.current.start, s.current.end)}, because Google shares them a few days late.
            </p>
          )}
        </Section>

        {a && cur && (
          <>
            <Section title="Visits to your website" intro={key === "90" ? "Each bar is one week. Tap a bar to see its number." : "Each bar is one day. Tap a bar to see its number."}>
              <Card>
                <VisitsChart data={buckets(snap, p, key)} unit={key === "90" ? "week" : "day"} />
              </Card>
            </Section>

            <Section title="Where your visitors came from" intro="How people got to your website during this period.">
              <Card>
                <SourceBars channels={cur.channels} total={cur.visits} />
              </Card>
            </Section>
          </>
        )}

        {s && (
          <Section
            title="What people searched on Google"
            intro="Searches where your website showed up. “Spot on Google” is your average place in the results — 1 is the very top, and 1 to 10 is usually the first page."
          >
            <Card className="!p-0 overflow-hidden">
              {s.top_queries.length === 0 ? (
                <p className="p-6 text-lg text-gray-600">No searches yet for this period.</p>
              ) : (
                <table className="w-full text-left text-lg">
                  <thead className="bg-gray-50 text-base text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold sm:px-6">Search</th>
                      <th className="px-2 py-3 text-right font-semibold">Clicks</th>
                      <th className="hidden px-2 py-3 text-right font-semibold sm:table-cell">Times shown</th>
                      <th className="px-4 py-3 text-right font-semibold sm:px-6">Spot on Google</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.top_queries.map((q) => (
                      <tr key={q.query} className="border-t border-gray-100">
                        <td className="px-4 py-3 text-gray-950 sm:px-6">
                          “{q.query}”<div className="text-base text-gray-600 sm:hidden">shown {n(q.impressions)} times</div>
                        </td>
                        <td className="px-2 py-3 text-right font-semibold tabular-nums">{n(q.clicks)}</td>
                        <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">{n(q.impressions)}</td>
                        <td className="px-4 py-3 text-right tabular-nums sm:px-6">{Math.round(q.avg_position)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            {s.current.totals.avg_position !== null && (
              <p className="mt-4 text-base leading-7 text-gray-600">
                Across all searches, your average spot was {s.current.totals.avg_position}
                {sCmp && s.previous.totals.avg_position !== null ? ` (before: ${s.previous.totals.avg_position})` : ""}. This
                average moves when you start showing up for new, harder searches, so the list above tells the clearer story.
              </p>
            )}
          </Section>
        )}

        </>)}

        {snap.rankings && snap.rankings.keywords.length > 0 && <RankingsSection r={snap.rankings} />}

        {snap.social && (snap.social.instagram || snap.social.facebook) && <SocialSection s={snap.social} />}

        {a && (
        <Section title="Your most-viewed pages" intro="The pages people looked at most on your website.">
          <Card className="!p-0 overflow-hidden">
            <ol>
              {a.top_pages.map((pg, i) => (
                <li key={pg.path} className="flex items-center gap-4 border-t border-gray-100 px-4 py-3 first:border-t-0 sm:px-6">
                  <span className="w-7 shrink-0 text-lg font-semibold text-gray-500">{i + 1}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg text-gray-950">{pageName(pg.path)}</span>
                    <span className="block truncate text-base text-gray-600">{snap.client.site}{pagePath(pg.path)}</span>
                  </span>
                  <span className="shrink-0 text-right text-lg font-semibold tabular-nums">
                    {n(pg.views)} <span className="block text-base font-normal text-gray-600">views</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </Section>
        )}

        {!(internal && snap.actions.items.length === 0) && (
        <Section title="What we did, and what’s next">
          {snap.actions.items.length === 0 ? (
            <Card>
              <p className="text-lg text-gray-700">We are updating this list. Your next weekly email will have the latest.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="text-xl font-bold text-gray-950">Done</h3>
                {done.length ? (
                  <ul className="mt-3 space-y-3">
                    {done.map((x) => (
                      <li key={x.item} className="flex gap-3 text-lg leading-7">
                        <span aria-hidden className="mt-0.5 text-emerald-700">✓</span>
                        <span>{x.item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-lg text-gray-600">Nothing marked done yet in this list.</p>
                )}
              </Card>
              <Card>
                <h3 className="text-xl font-bold text-gray-950">Coming up</h3>
                <ul className="mt-3 space-y-4">
                  {next.map((x) => (
                    <li key={x.item} className="text-lg leading-7">
                      <span
                        className={`mr-2 inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                          x.status.toLowerCase().includes("ok") ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {x.status}
                      </span>
                      {x.item}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
          {snap.actions.updated && snap.actions.items.length > 0 && (
            <p className="mt-3 text-base text-gray-600">List last reviewed {fmtDay(snap.actions.updated)}.</p>
          )}
        </Section>
        )}

        <footer className="mt-12 rounded-2xl border border-gray-200 bg-white p-5 text-base leading-7 text-gray-700 sm:p-7">
          <p>
            <span className="font-semibold text-gray-950">How fresh is this?</span>{" "}
            {snap.data_through.analytics && <>Website numbers run through {fmtDayLong(snap.data_through.analytics)}.</>}
            {snap.data_through.search && <> Google search numbers run through {fmtDayLong(snap.data_through.search)} — Google shares them 2 to 3 days late.</>}{" "}
            This page was last updated{" "}
            {generated.toLocaleString("en-US", { timeZone: snap.timezone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.
          </p>
          <p className="mt-2">
            Numbers come from Google Analytics and Google Search Console{snap.social ? ", plus Instagram and Facebook" : ""}. Small numbers can swing a lot from one period to the next, so look at the
            longer views for the bigger picture. Questions? Just reply to your weekly report email.
          </p>
          <p className="mt-4 text-sm text-gray-500">Prepared by BuildKind Tech · Private link — please don’t share it publicly.</p>
        </footer>
      </main>
    </div>
  );
}
