import { format } from "date-fns";
import { money } from "@/lib/utils";
import { summaryLines, type ReportExport } from "@/lib/trade-report-export";
import { CompanyMark } from "@/components/documents/CompanyMark";
import { Panel, Row } from "@/components/documents/TradeDocument";

type Issuer = Parameters<typeof CompanyMark>[0]["pharmacy"];

/** A table under a pine heading bar, as on the other printed documents. */
function Table({ title, head, children, note }: { title: string; head: { label: string; right?: boolean }[]; children: React.ReactNode; note?: string }) {
  return (
    <section className="mt-4 overflow-hidden rounded-md border border-rule [break-inside:avoid-page]">
      <h2 className="bg-pine-800 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">{title}</h2>
      <table className="w-full text-[11px]">
        <thead className="bg-shelf text-[10px] uppercase tracking-[0.08em] text-foil">
          <tr>
            {head.map((h) => (
              <th key={h.label} className={h.right ? "px-2 py-1.5 text-right font-semibold" : "px-2 py-1.5 text-left font-semibold"}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {note ? <p className="border-t border-rule px-3 py-2 text-[10px] text-foil">{note}</p> : null}
    </section>
  );
}

const td = "border-t border-rule px-2 py-1.5";
const tdRight = `${td} text-right tabular-nums`;

/**
 * The trade report as a printed document: the business's letterhead, report details and
 * summary, then top customers or suppliers, top items and every invoiced order. Same sheet,
 * palette and section bars as quotations and invoices.
 */
export function TradeReportSheet({ data, issuer }: { data: ReportExport; issuer: Issuer }) {
  const seller = data.side === "seller";
  const lines = summaryLines(data);

  return (
    <article className="mx-auto w-full max-w-[210mm] bg-white px-8 py-7 text-ink shadow-panel print:shadow-none">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl tracking-wide text-pine-900">{data.title.toUpperCase()}</h1>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foil">Trade report · {data.periodLabel}</p>
        </div>
        <div className="text-right text-[11px]">
          <p className="font-semibold uppercase tracking-[0.12em] text-foil">Generated</p>
          <p className="mt-1 font-mono text-sm text-pine-900">{format(data.generated, "dd MMM yyyy HH:mm")}</p>
        </div>
      </header>
      <div className="mt-3 h-px bg-pine-700" />

      <div className="mt-4 grid gap-3 md:grid-cols-2 print:grid-cols-2">
        <CompanyMark pharmacy={issuer} eyebrow={seller ? "Sales of" : "Purchases of"} />
        <Panel title="Report details">
          <Row label="Period" value={data.periodLabel} />
          <Row label="From" value={format(data.since, "dd MMM yyyy")} />
          <Row label="To" value={format(data.generated, "dd MMM yyyy")} />
          <Row label="Invoiced orders" value={String(data.orders.length)} />
        </Panel>
      </div>

      <section className="mt-4 overflow-hidden rounded-md border border-rule [break-inside:avoid-page]">
        <h2 className="bg-pine-800 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">Summary</h2>
        <div className="grid gap-x-6 gap-y-2 bg-white px-3 py-3 md:grid-cols-2 print:grid-cols-2">
          {lines.map((line) => (
            <Row key={line.label} label={line.label} value={line.money ? money(line.value) : String(line.value)} />
          ))}
        </div>
      </section>

      <Table
        title={seller ? "Top customers" : "Top suppliers"}
        head={[{ label: seller ? "Customer" : "Supplier" }, { label: "Orders", right: true }, { label: "Invoiced", right: true }, { label: "Paid", right: true }, { label: "Balance", right: true }]}
      >
        {data.summary.parties.map((p) => (
          <tr key={p.name}>
            <td className={td}>{p.name}</td>
            <td className={tdRight}>{p.orders}</td>
            <td className={tdRight}>{money(p.invoiced)}</td>
            <td className={tdRight}>{money(p.paid)}</td>
            <td className={tdRight}>{money(p.balance)}</td>
          </tr>
        ))}
        {data.summary.parties.length === 0 ? (
          <tr>
            <td colSpan={5} className={`${td} text-center text-foil`}>
              No invoiced orders in this period.
            </td>
          </tr>
        ) : null}
      </Table>

      <Table
        title={seller ? "Top items sold" : "Top items bought"}
        head={[{ label: "Item" }, { label: "Pack" }, { label: "Quantity", right: true }, { label: "Value (before tax)", right: true }]}
      >
        {data.summary.items.map((item) => (
          <tr key={item.name}>
            <td className={td}>{item.name}</td>
            <td className={td}>{item.unit ?? ""}</td>
            <td className={tdRight}>{item.quantity.toLocaleString()}</td>
            <td className={tdRight}>{money(item.value)}</td>
          </tr>
        ))}
        {data.summary.items.length === 0 ? (
          <tr>
            <td colSpan={4} className={`${td} text-center text-foil`}>
              No invoiced items in this period.
            </td>
          </tr>
        ) : null}
      </Table>

      <Table
        title="Invoiced orders"
        head={[
          { label: "Invoice" },
          { label: "Date" },
          { label: seller ? "Customer" : "Supplier" },
          { label: "Status" },
          { label: "Due" },
          { label: "Total", right: true },
          { label: "Paid", right: true },
          { label: "Balance", right: true },
        ]}
        note="Invoiced orders that were not cancelled or declined, at the invoiced total including tax. Item values above are before tax."
      >
        {data.orders.map((o) => (
          <tr key={`${o.invoiceNo}-${o.order}`} className="[break-inside:avoid]">
            <td className={`${td} font-mono text-[10px]`}>{o.invoiceNo}</td>
            <td className={`${td} whitespace-nowrap`}>{o.invoicedOn}</td>
            <td className={td}>{o.party}</td>
            <td className={td}>{o.status}</td>
            <td className={`${td} whitespace-nowrap`}>{o.dueOn}</td>
            <td className={tdRight}>{money(o.total)}</td>
            <td className={tdRight}>{money(o.paid)}</td>
            <td className={tdRight}>{money(o.balance)}</td>
          </tr>
        ))}
        {data.orders.length ? (
          <tr className="font-semibold text-pine-900">
            <td className={td} colSpan={5}>
              Total
            </td>
            <td className={tdRight}>{money(data.totals.total)}</td>
            <td className={tdRight}>{money(data.totals.paid)}</td>
            <td className={tdRight}>{money(data.totals.balance)}</td>
          </tr>
        ) : (
          <tr>
            <td colSpan={8} className={`${td} text-center text-foil`}>
              No invoiced orders in this period.
            </td>
          </tr>
        )}
      </Table>

      <footer className="mt-8 text-center text-[10px] text-foil">{data.title} made with Parallax</footer>
    </article>
  );
}
