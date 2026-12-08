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
};
