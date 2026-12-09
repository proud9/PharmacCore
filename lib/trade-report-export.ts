import { format } from "date-fns";
import type { Side } from "./trade";
import { effectiveStatus, statusLabel, termsText } from "./trade";
import type { Tenant } from "./tenant";
import { REPORT_PERIODS, invoicedOrders, reportSince, sideReport, type SideReport } from "./trade-report";

/**
 * Everything a downloaded trade report holds, in one shape for CSV, Excel and the printable PDF
 * page: the summary (SideReport) and one row per invoiced order. Money stays numeric here; each
 * format writes it its own way.
 */
export type ReportExport = {
  side: Side;
  title: string;
  orgName: string;
  periodLabel: string;
  since: Date;
  generated: Date;
  summary: SideReport;
  orderHeader: string[];
  orders: { invoiceNo: string; invoicedOn: string; party: string; order: string; po: string; status: string; terms: string; dueOn: string; total: number; paid: number; balance: number }[];
  totals: { total: number; paid: number; balance: number };
};

export async function reportExport(t: Tenant, side: Side, period: string | undefined): Promise<ReportExport> {
  const { days, since } = reportSince(period);
  const [summary, rows] = await Promise.all([sideReport(t, side, since), invoicedOrders(t, side, since)]);
  const orders = rows.map((o) => {
    const total = o.quotedAmount ?? 0;
    return {
      invoiceNo: o.invoiceNo ?? "",
      invoicedOn: o.invoicedAt ? format(o.invoicedAt, "dd MMM yyyy") : "",
      party: side === "seller" ? o.buyerName : o.sellerName,
      order: o.inquiryNo,
      po: o.poNumber ?? "",
      status: statusLabel(effectiveStatus(o), side),
      terms: termsText(o.paymentTerms, o.creditDays),
      dueOn: o.dueOn ? format(o.dueOn, "dd MMM yyyy") : "",
      total,
      paid: o.amountPaid,
      balance: Math.max(0, total - o.amountPaid),
    };
  });
  const sum = (pick: (o: (typeof orders)[number]) => number) => orders.reduce((s, o) => s + pick(o), 0);
  return {
    side,
    title: side === "seller" ? "Sales report" : "Purchases report",
    orgName: t.org.name,
    periodLabel: REPORT_PERIODS.find((p) => Number(p.value) === days)?.label ?? `Last ${days} days`,
    since,
    generated: new Date(),
    summary,
    orderHeader: ["Invoice no.", "Invoiced on", side === "seller" ? "Customer" : "Supplier", "Order", "Purchase order", "Status", "Terms", "Due on", "Total", "Paid", "Balance"],
    orders,
    totals: { total: sum((o) => o.total), paid: sum((o) => o.paid), balance: sum((o) => o.balance) },
  };
}

/** File name without extension, e.g. sales-2026-12-03. */
export function reportFileName(data: ReportExport) {
  return `${data.side === "seller" ? "sales" : "purchases"}-${format(data.generated, "yyyy-MM-dd")}`;
}

/** Words for the summary, shared by Excel and the printable page. */
export function summaryLines(data: ReportExport): { label: string; value: number; money: boolean }[] {
  const s = data.summary;
  const seller = data.side === "seller";
  return [
    { label: seller ? "Sales invoiced" : "Purchases invoiced", value: s.invoiced.amount, money: true },
    { label: "Orders invoiced", value: s.invoiced.orders, money: false },
    { label: seller ? "Payments received" : "Payments made", value: s.payments.amount, money: true },
    { label: seller ? "Owed to you now" : "You owe now", value: s.open.balance, money: true },
    { label: "Overdue now", value: s.open.overdue, money: true },
    { label: seller ? "Quotes sent" : "Quotes received", value: s.quotes.total, money: false },
    { label: "Quotes accepted", value: s.quotes.won, money: false },
    { label: seller ? "Declined, cancelled or expired" : "Turned down, cancelled or expired", value: s.quotes.lost, money: false },
    { label: seller ? "Waiting for the buyer" : "Waiting for you", value: s.quotes.open, money: false },
  ];
}
