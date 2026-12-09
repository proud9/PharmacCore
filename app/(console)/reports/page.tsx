import { redirect } from "next/navigation";
import { pageTenant } from "@/lib/tenant";
import { reportTabs } from "@/components/reports/ReportTabs";

/** Reports opens on the first report this account type has: Selling, Buying or the Sales counter. */
export default async function ReportsPage() {
  const t = await pageTenant();
  redirect(reportTabs(t.org.kind)[0]?.href ?? "/dashboard");
}
