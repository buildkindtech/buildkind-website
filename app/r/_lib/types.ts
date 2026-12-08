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
  analytics: {
    current: { start: string; end: string; totals: AnalyticsTotals };
    previous: { start: string; end: string; complete: boolean; totals: AnalyticsTotals };
    top_pages: { path: string; views: number; visits: number }[];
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

export type Snapshot = {
  schema: number;
  generated_at: string;
  timezone: string;
  client: { slug: string; name: string; site: string; tier: string };
  definitions: { events: Record<string, string> } & Record<string, unknown>;
  data_through: { analytics: string; search: string | null; analytics_first_day: string | null };
  periods: Record<string, Period>;
  daily: {
    analytics: { date: string; visits: number; visits_from_search: number; engaged_visits: number }[];
    search: { date: string; clicks: number; impressions: number }[];
  };
  actions: { items: { status: string; item: string }[]; updated: string | null; stale: boolean; age_days?: number; note: string };
  rankings?: Rankings | null;
};
