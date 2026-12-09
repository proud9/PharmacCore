import type { Metadata } from "next";
import { pageTenant } from "@/lib/tenant";
import type { ListParams } from "@/lib/paging";
import { TradeReport } from "@/components/reports/TradeReport";

export const metadata: Metadata = { title: "Selling report · Parallax" };

/** What this business sold to other businesses over a period. */
export default async function SellingReportPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const t = await pageTenant("sell");
  return <TradeReport t={t} side="seller" query={await searchParams} />;
}
