import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSnapshot, slugForToken } from "../_lib/reports";
import ReportView from "./ReportView";

// Private, per-client report. Always read the latest snapshot; never cache or index.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = await slugForToken((await params).token);
  const snap = slug ? await loadSnapshot(slug) : null;
  return {
    title: snap ? `${snap.client.name} — Website report | BuildKind Tech` : "Report not found | BuildKind Tech",
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
  };
}

export default async function ReportPage({ params }: Props) {
  const slug = await slugForToken((await params).token);
  if (!slug) notFound();
  const snap = await loadSnapshot(slug);
  if (!snap) notFound();
  return <ReportView snap={snap} />;
}
