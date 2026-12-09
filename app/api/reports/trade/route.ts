import { NextResponse } from "next/server";
import { format } from "date-fns";
import { apiTenant } from "@/lib/tenant";
import { can } from "@/lib/capabilities";
import { csvCell } from "@/lib/stocksheet";
import { reportExport, reportFileName } from "@/lib/trade-report-export";
import { buildTradeReportWorkbook } from "@/lib/xlsx";

/**
 * GET ?side=seller|buyer&period=30|90|365&format=csv|xlsx: the trade report as a file.
 * CSV holds the invoiced orders; Excel adds a Summary sheet. Only this business's own side.
 * (The PDF is the printable page /documents/reports/[side].)
 */
export async function GET(request: Request) {
  const auth = await apiTenant(["sell", "buy"], { write: false });
  if (!auth.ok) return auth.response;
  const { t } = auth;
  const params = new URL(request.url).searchParams;
  const side = params.get("side") === "buyer" ? "buyer" : "seller";
  if (!can(t.org.kind, side === "seller" ? "sell" : "buy")) {
    return NextResponse.json({ error: "Your account can't do that." }, { status: 403 });
  }
  const data = await reportExport(t, side, params.get("period") ?? undefined);
  const name = reportFileName(data);

  if (params.get("format") === "xlsx") {
    return new NextResponse(new Uint8Array(await buildTradeReportWorkbook(data)), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      },
    });
  }

  const rows: (string | number | null)[][] = [
    [data.title, data.orgName],
    ["Period", `${data.periodLabel} (from ${format(data.since, "dd MMM yyyy")})`],
    ["Generated", format(data.generated, "dd MMM yyyy HH:mm")],
    [],
    data.orderHeader,
    ...data.orders.map((o) => [o.invoiceNo, o.invoicedOn, o.party, o.order, o.po, o.status, o.terms, o.dueOn, o.total.toFixed(2), o.paid.toFixed(2), o.balance.toFixed(2)]),
    ["", "", "", "", "", "", "", "Total", data.totals.total.toFixed(2), data.totals.paid.toFixed(2), data.totals.balance.toFixed(2)],
  ];
  // BOM so Excel reads the file as UTF-8.
  const csv = "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
  });
}
