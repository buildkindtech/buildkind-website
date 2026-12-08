import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OVERVIEW_SLUG, loadSnapshot, slugForToken } from "../../../_lib/reports";
import ReportView from "../../ReportView";

// Aaron-only site detail: /r/<overview-token>/s/<slug>. Only the all-sites link opens these;
// a client's own link never reaches another client's page.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token, slug } = await params;
  const ok = (await slugForToken(token)) === OVERVIEW_SLUG;
  const snap = ok && slug !== OVERVIEW_SLUG ? await loadSnapshot(slug) : null;
  return {
    title: snap ? `${snap.client.name} — site detail | BuildKind Tech` : "Report not found | BuildKind Tech",
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
  };
}

export default async function SiteDetailPage({ params }: Props) {
  const { token, slug } = await params;
  if ((await slugForToken(token)) !== OVERVIEW_SLUG || slug === OVERVIEW_SLUG) notFound();
  const snap = await loadSnapshot(slug);
  if (!snap) notFound();
  return <ReportView snap={snap} internal backHref={`/r/${token}`} />;
}
