import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTenant } from "@/lib/tenant";
import { DEFAULT_PERIOD, REPORT_PERIODS } from "@/lib/trade-report";
import { reportExport } from "@/lib/trade-report-export";
import { DocumentFrame } from "@/components/documents/DocumentFrame";
import { TradeReportSheet } from "@/components/documents/TradeReportSheet";
import { AutoPrint } from "@/components/documents/AutoPrint";

export const metadata: Metadata = { title: "Report · Parallax" };

/**
 * The Selling or Buying report as a printable document ("Download report → PDF"): the browser's
 * print dialog saves it as PDF, like every other Parallax document. ?print=1 opens the dialog.
 */
export default async function TradeReportDocument({
  params,
  searchParams,
}: {
  params: Promise<{ side: string }>;
  searchParams: Promise<{ period?: string; print?: string }>;
}) {
  const [{ side: slug }, query] = await Promise.all([params, searchParams]);
  if (slug !== "selling" && slug !== "buying") notFound();
  const side = slug === "selling" ? "seller" : "buyer";
  const t = await pageTenant(side === "seller" ? "sell" : "buy");
  const period = REPORT_PERIODS.some((p) => p.value === query.period) ? query.period! : DEFAULT_PERIOD;
  const data = await reportExport(t, side, period);
  const org = t.org;

  return (
    <DocumentFrame back={`/reports/${slug}${period === DEFAULT_PERIOD ? "" : `?period=${period}`}`}>
      <TradeReportSheet
        data={data}
        issuer={{ id: org.id, name: org.name, phone: org.phone, email: org.email, address: org.address, website: org.website, tpin: org.tpin, logoPath: org.logoPath }}
      />
      {query.print === "1" ? <AutoPrint /> : null}
    </DocumentFrame>
  );
}
