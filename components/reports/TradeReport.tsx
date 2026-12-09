import { format } from "date-fns";
import type { Side } from "@/lib/trade";
import type { Tenant } from "@/lib/tenant";
import { DEFAULT_PERIOD, REPORT_PERIODS, reportSince, sideReport } from "@/lib/trade-report";
import type { ListParams } from "@/lib/paging";
import { money } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { MixChart } from "@/components/charts";
import { ListFilter } from "@/components/search/ListSearch";
import { ReportTabs } from "./ReportTabs";
import { DownloadReportMenu } from "./DownloadReportMenu";

const WORDS = {
  seller: { title: "Selling", invoiced: "Sales invoiced", paid: "Payments received", open: "Owed to you now", party: "Customer", parties: "Top customers", items: "Top items sold", quotes: "Quotes you sent", won: "Accepted", lost: "Declined, cancelled or expired", waiting: "Waiting for the buyer" },
  buyer: { title: "Buying", invoiced: "Purchases invoiced", paid: "Payments made", open: "You owe now", party: "Supplier", parties: "Top suppliers", items: "Top items bought", quotes: "Quotes you received", won: "Accepted", lost: "Turned down, cancelled or expired", waiting: "Waiting for you" },
};

/**
 * One side of the trade report (/reports/selling or /reports/buying): totals for the period,
 * what is owed now, top customers or suppliers, quotes, and top items. The page checks the
 * capability; this renders it.
 */
export async function TradeReport({ t, side, query }: { t: Tenant; side: Side; query: ListParams }) {
  const period = REPORT_PERIODS.some((p) => p.value === query.period) ? query.period! : DEFAULT_PERIOD;
  const { since } = reportSince(period);
  const periodLabel = REPORT_PERIODS.find((p) => p.value === period)!.label.toLowerCase();
  const report = await sideReport(t, side, since);
  const seller = side === "seller";
  const words = WORDS[side];
  const winRate = report.quotes.total ? Math.round((report.quotes.won / report.quotes.total) * 100) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title={words.title}
        description={
          seller
            ? `What you sold to other businesses, ${periodLabel}: invoiced, paid, owed to you, quotes and top items.`
            : `What you bought from suppliers, ${periodLabel}: invoiced, paid, what you owe, quotes and top items.`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <ListFilter param="period" label="Period" options={REPORT_PERIODS.map((p) => ({ value: p.value === DEFAULT_PERIOD ? "" : p.value, label: p.label }))} />
            </div>
            <DownloadReportMenu side={side} period={period} />
          </div>
        }
      />
      <ReportTabs kind={t.org.kind} current={side === "seller" ? "selling" : "buying"} />

      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label={words.invoiced} value={money(report.invoiced.amount)} hint={`${report.invoiced.orders} order${report.invoiced.orders === 1 ? "" : "s"}`} />
        <StatCard label={words.paid} value={money(report.payments.amount)} hint={`${report.payments.count} payment${report.payments.count === 1 ? "" : "s"}`} />
        <StatCard label={words.open} value={money(report.open.balance)} hint={`${report.open.orders} unpaid invoice${report.open.orders === 1 ? "" : "s"}, any date`} />
        <StatCard label="Overdue now" value={money(report.open.overdue)} hint="Past the due date" />
      </div>

      <div className="mb-6">
      <div className="rounded-2xl border border-pine-900/10 bg-white p-5 shadow-panel">
        <h3 className="mb-3 font-display text-xl text-pine-900">{words.parties}</h3>
        <div className="overflow-x-auto">
          <table className="table-grid min-w-[560px]">
            <thead>
              <tr>
                <th>{words.party}</th>
                <th className="text-right">Orders</th>
                <th className="text-right">Invoiced</th>
                <th className="text-right">Paid</th>
                <th className="text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {report.parties.map((row) => (
                <tr key={row.name}>
                  <td className="font-semibold text-pine-900">{row.name}</td>
                  <td className="text-right tabular-nums">{row.orders}</td>
                  <td className="text-right tabular-nums">{money(row.invoiced)}</td>
                  <td className="text-right tabular-nums">{money(row.paid)}</td>
                  <td className={row.balance > 0 ? "text-right font-semibold tabular-nums text-pine-900" : "text-right tabular-nums text-ink/60"}>
                    {money(row.balance)}
                  </td>
                </tr>
              ))}
              {report.parties.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-ink/60">
                    No invoiced orders in this period.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-pine-900/10 bg-white p-5 shadow-panel">
          <h3 className="mb-1 font-display text-xl text-pine-900">{words.quotes}</h3>
          <p className="mb-4 text-sm text-ink/60">Quotes {seller ? "sent" : "received"} in the period and what became of them.</p>
          <dl className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Quotes", value: report.quotes.total },
              { label: words.won, value: report.quotes.won },
              { label: words.lost, value: report.quotes.lost },
              { label: words.waiting, value: report.quotes.open },
            ].map((cell) => (
              <div key={cell.label} className="rounded-xl bg-shelf px-3 py-2">
                <dt className="text-xs text-ink/60">{cell.label}</dt>
                <dd className="font-display text-2xl text-pine-900">{cell.value}</dd>
              </div>
            ))}
          </dl>
          {winRate !== null ? (
            <p className="mt-3 text-sm text-ink/70">
              {seller ? "Win rate" : "Accepted"}: <span className="font-semibold text-pine-900">{winRate}%</span>
            </p>
          ) : null}
        </div>
        <div className="rounded-2xl border border-pine-900/10 bg-white p-5 shadow-panel">
          <h3 className="mb-3 font-display text-xl text-pine-900">{words.items}</h3>
          {report.items.length ? (
            <>
              <MixChart label={seller ? "Sold (ZMW)" : "Bought (ZMW)"} data={report.items.map((item) => ({ name: item.name, value: Number(item.value.toFixed(2)) }))} />
              <table className="table-grid mt-4">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="text-right">Quantity</th>
                    <th className="text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {report.items.map((item) => (
                    <tr key={item.name}>
                      <td>
                        {item.name}
                        {item.unit ? <span className="text-xs text-ink/55"> · {item.unit}</span> : null}
                      </td>
                      <td className="text-right tabular-nums">{item.quantity.toLocaleString()}</td>
                      <td className="text-right tabular-nums">{money(item.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-ink/60">No invoiced items in this period.</p>
          )}
        </div>
      </div>

      <p className="mt-6 text-xs text-ink/50">
        Counts invoiced orders (not cancelled or declined), at the invoiced total including tax. Item values are before tax. Includes
        {seller ? " customers" : " suppliers"} on your private list. Generated {format(new Date(), "dd MMM yyyy HH:mm")}.
      </p>
    </div>
  );
}
