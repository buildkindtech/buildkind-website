// Shape of the snapshot written by mission-control/jobs/client-reports/collect.py (schema 1).

export type Channels = Record<string, number>;

export type AnalyticsTotals = {
  visits: number;
  people: number;
  engaged_visits: number;
  page_views: number;
  visits_from_search: number;
  channels: Channels;
  events: Record<string, number>;
};

export type SearchTotals = { clicks: number; impressions: number; avg_position: number | null };
export type SearchRow = { clicks: number; impressions: number; avg_position: number; query?: string; page?: string };

export type Period = {
  days: number;
  /** Missing when the site has no readable GA4 property (see Snapshot.sources.analytics). */
  analytics?: {
    current: { start: string; end: string; totals: AnalyticsTotals };
    previous: { start: string; end: string; complete: boolean; totals: AnalyticsTotals };
    top_pages: { path: string; views: number; visits: number }[];
    top_events?: { event: string; count: number }[];
  };
  search?: {
    current: { start: string; end: string; totals: SearchTotals };
    previous: { start: string; end: string; totals: SearchTotals };
    top_queries: SearchRow[];
    top_pages: SearchRow[];
  };
};

export type RankChange = number | "new" | "lost" | null;

/** Weekly rank check (ranks.py). Ranks are null when not found; *_checked false means the lookup did not run or failed. */
export type RankRow = {
  keyword: string;
  google: number | null;
  google_checked: boolean;
  google_change: RankChange;
  map_pack: number | null;
  map_pack_checked: boolean;
  map_pack_change: RankChange;
  maps: number | null;
  maps_checked: boolean;
  maps_change: RankChange;
};

export type Rankings = {
  checked: string;
  previous_checked: string | null;
  location: string | null;
  device: string | null;
  maps_depth: number;
  keywords: RankRow[];
  search_console: {
    start: string;
    end: string;
    tracked: { keyword: string; impressions: number; clicks: number; avg_position: number | null }[];
    top_queries: { query: string; impressions: number; clicks: number; avg_position: number }[];
  } | null;
};

/** Written by a per-client social job (e.g. pt-meta-insights.py) into state/client-reports/social/<slug>.json. Any number may be null. */
export type SocialPost = { date: string; type: string; title: string; url: string | null; views: number | null; reach: number | null; interactions: number | null };
export type Social = {
  captured_at: string;
  instagram?: {
    url: string;
    followers: number | null;
    last_28: { start: string; end: string; views: number | null; reach: number | null; profile_visits: number | null; link_taps: number | null };
    posts: SocialPost[];
  };
  facebook?: {
    url: string;
    followers: number | null;
    last_28: { start: string; end: string; views: number | null; reach: number | null; page_visits: number | null };
    posts: SocialPost[];
  };
};

export type Snapshot = {
  schema: number;
  generated_at: string;
  timezone: string;
  client: { slug: string; name: string; site: string | null; tier: string; group?: string; ledger_status?: string };
  definitions: { events: Record<string, string> } & Record<string, unknown>;
  data_through: { analytics: string | null; search: string | null; analytics_first_day: string | null };
  periods: Record<string, Period>;
  daily: {
    analytics: { date: string; visits: number; visits_from_search: number; engaged_visits: number }[];
    search: { date: string; clicks: number; impressions: number }[];
  };
  actions: { items: { status: string; item: string }[]; updated: string | null; stale: boolean; age_days?: number; note: string };
  rankings?: Rankings | null;
  health?: Health | null;
  social?: Social | null;
  sources?: Record<string, SourceStatus>;
  notes?: string[];
};

/** "connected" | "not connected" | "error" | "partial" | "not tracked", with why + what unlocks it when not connected. */
export type SourceStatus = { status: string; property?: string; reason?: string; unlock?: string; approver?: string };

export type PsiResult = {
  ok: boolean;
  source?: "pagespeed-api" | "lighthouse-local";
  scores?: Record<string, number | null>;
  lab?: Record<string, string | null>;
  field?: { overall?: string; lcp_ms?: number | null; inp_ms?: number | null; cls?: number | null; origin_fallback?: boolean } | null;
  field_note?: string | null;
  fetched?: string;
  error?: string;
};

type Check = { ok: boolean; error?: string };

/** Written by mission-control/jobs/client-reports/sitehealth.py. Every block carries ok/error. */
export type Health = {
  checked_at: string;
  domain: string;
  http: {
    ok: boolean;
    https: boolean;
    home: { url: string; status: number | null; final_url?: string; ms?: number; error?: string };
    pages: { url: string; status: number | null; ms?: number; error?: string }[];
  };
  tls: Check & { expires?: string; days_left?: number; issuer?: string };
  domain_reg: Check & { domain?: string; expires?: string; days_left?: number; registrar?: string };
  seo: Check & {
    title?: string;
    description?: string;
    canonical?: string;
    noindex?: boolean;
    h1_count?: number;
    h1?: string[];
    og_title?: boolean;
    og_image?: boolean;
    viewport?: boolean;
    robots_txt?: boolean;
    robots_blocks_all?: boolean;
    sitemap?: boolean;
    sitemap_url?: string | null;
    sitemap_entries?: number | null;
    issues?: string[];
  };
  ga4: Check & { ga4_ids?: string[]; gtm_ids?: string[]; found_in?: string | null };
  links: Check & { checked?: number; found?: number; broken?: { url: string; status: number | null; error?: string | null }[] };
  freshness: Check & { last_modified_header?: string | null; sitemap_newest_lastmod?: string | null };
  psi: { mobile: PsiResult; desktop: PsiResult } | null;
  psi_reused?: boolean;
  psi_stale?: boolean;
};

export type OverviewRow = {
  slug: string;
  name: string;
  client: string | null;
  tier: string;
  ledger_status: string | null;
  site: string | null;
  http_status: number | null;
  response_ms: number | null;
  https: boolean | null;
  speed_mobile: number | null;
  speed_desktop: number | null;
  speed_source: string | null;
  speed_stale: boolean;
  ssl_days_left: number | null;
  ssl_expires: string | null;
  domain_days_left: number | null;
  domain_expires: string | null;
  visits_7: number | null;
  visits_7_prev: number | null;
  visits_28: number | null;
  visits_28_prev: number | null;
  search_clicks_28: number | null;
  search_impressions_28: number | null;
  search_position_28: number | null;
  ga4_tags_on_site: string[] | null;
  seo_issue_count: number;
  broken_links: number;
  sources: Record<string, string>;
  top_issue: string | null;
  top_issue_level: "bad" | "warn" | "pending" | "info" | "ok";
  warnings: { level: string; text: string }[];
};

/** reports/all-sites.json — Aaron-only overview, one row per client site. */
export type Overview = {
  schema: number;
  kind: "all-sites";
  generated_at: string;
  timezone: string;
  summary: Record<string, number>;
  rows: OverviewRow[];
};
