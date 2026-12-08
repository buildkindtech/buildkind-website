import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OVERVIEW_SLUG, loadOverview, loadSnapshot, slugForToken } from "../_lib/reports";
import OverviewView from "./OverviewView";
import ReportView from "./ReportView";

// Private report. Always read the latest snapshot; never cache or index.
// A client link shows that client's report; Aaron's link (slug "all-sites") shows the all-sites overview.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

const PRIVATE_META = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer" as const,
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = await slugForToken((await params).token);
  if (slug === OVERVIEW_SLUG) return { title: "All client websites | BuildKind Tech", ...PRIVATE_META };
  const snap = slug ? await loadSnapshot(slug) : null;
  return { title: snap ? `${snap.client.name} — Website report | BuildKind Tech` : "Report not found | BuildKind Tech", ...PRIVATE_META };
}

export default async function ReportPage({ params }: Props) {
  const { token } = await params;
  const slug = await slugForToken(token);
  if (!slug) notFound();
  if (slug === OVERVIEW_SLUG) {
    const ov = await loadOverview();
    if (!ov) notFound();
    return <OverviewView ov={ov} token={token} />;
  }
  const snap = await loadSnapshot(slug);
  if (!snap) notFound();
  // Client link: ReportView is a client component, so strip Aaron-only fields (gap reasons, notes, health)
  // before they are serialized into the page.
  const { sources: _s, notes: _n, health: _h, ...clientSnap } = snap;
  void _s; void _n; void _h;
  return <ReportView snap={clientSnap} />;
}
