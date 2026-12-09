import { startOfDay, subDays } from "date-fns";
import { Prisma } from "@prisma/client";
import type { Side } from "./trade";
import type { Tenant } from "./tenant";

/**
 * The trade report: what a business sold (seller side) and bought (buyer side) over a period,
 * from TradeOrder / TradeOrderItem / TradePayment. Every total comes from the database
 * (aggregate, groupBy, or SQL inside t.tx so row-level security applies); no order list is
 * loaded whole. Offline orders (a private contact on the other side) count too.
 */

export const REPORT_PERIODS = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
] as const;
export const DEFAULT_PERIOD = "90";

export function reportSince(period: string | undefined, now = new Date()) {
  const days = REPORT_PERIODS.some((p) => p.value === period) ? Number(period) : Number(DEFAULT_PERIOD);
  return { days, since: subDays(startOfDay(now), days) };
}

/** Orders that count as trade: invoiced, and not called off. */
const LIVE = { status: { notIn: ["CANCELLED", "DECLINED"] } };
const OPEN = { invoicedAt: { not: null }, status: { notIn: ["CANCELLED", "DECLINED", "CLOSED"] } };

export type PartyRow = { name: string; orders: number; invoiced: number; paid: number; balance: number };
export type ItemRow = { name: string; unit: string | null; quantity: number; value: number };

export type SideReport = {
  side: Side;
  invoiced: { amount: number; orders: number };
  payments: { amount: number; count: number };
  open: { balance: number; overdue: number; orders: number };
  quotes: { total: number; won: number; lost: number; open: number };
  parties: PartyRow[];
  items: ItemRow[];
};

export async function sideReport(t: Tenant, side: Side, since: Date, now = new Date()): Promise<SideReport> {
  const me = side === "seller" ? { sellerOrgId: t.org.id } : { buyerOrgId: t.org.id };
  const partyField = side === "seller" ? "buyerName" : "sellerName";
  const today = startOfDay(now);
  const inPeriod = { ...me, ...LIVE, invoicedAt: { gte: since } };

  const [invoiced, payments, open, overdue, quoted, won, lost, expired, parties, items] = await Promise.all([
    t.db.tradeOrder.aggregate({ where: inPeriod, _sum: { quotedAmount: true }, _count: true }),
    t.db.tradePayment.aggregate({ where: { paidOn: { gte: since }, order: me }, _sum: { amount: true }, _count: true }),
    t.db.tradeOrder.aggregate({ where: { ...me, ...OPEN }, _sum: { quotedAmount: true, amountPaid: true }, _count: true }),
    t.db.tradeOrder.aggregate({ where: { ...me, ...OPEN, dueOn: { lt: today } }, _sum: { quotedAmount: true, amountPaid: true } }),
    t.db.tradeOrder.count({ where: { ...me, quotedAt: { gte: since } } }),
    t.db.tradeOrder.count({ where: { ...me, quotedAt: { gte: since }, orderedAt: { not: null } } }),
    t.db.tradeOrder.count({ where: { ...me, quotedAt: { gte: since }, orderedAt: null, status: { in: ["DECLINED", "CANCELLED"] } } }),
    t.db.tradeOrder.count({ where: { ...me, quotedAt: { gte: since }, status: "QUOTED", validUntil: { lt: now } } }),
    t.db.tradeOrder.groupBy({
      by: [partyField],
      where: inPeriod,
      _sum: { quotedAmount: true, amountPaid: true },
      _count: { _all: true },
      orderBy: { _sum: { quotedAmount: "desc" } },
      take: 10,
    }),
    // Quantities sent when dispatched, otherwise as ordered; value before tax.
    t.tx((tx) =>
      tx.$queryRaw<{ name: string; unit: string | null; quantity: bigint | number; value: number | null }[]>(Prisma.sql`
        SELECT i."name" AS "name", MAX(i."unit") AS "unit",
          SUM(COALESCE(i."qtyDispatched", i."quantity")) AS "quantity",
          SUM(COALESCE(i."qtyDispatched", i."quantity") * COALESCE(i."unitPrice", 0)) AS "value"
        FROM "TradeOrderItem" i JOIN "TradeOrder" o ON o."id" = i."orderId"
        WHERE ${side === "seller" ? Prisma.sql`o."sellerOrgId" = ${t.org.id}` : Prisma.sql`o."buyerOrgId" = ${t.org.id}`}
          AND o."invoicedAt" >= ${since} AND o."status" NOT IN ('CANCELLED', 'DECLINED')
        GROUP BY i."name"
        ORDER BY "value" DESC NULLS LAST
        LIMIT 10`),
    ),
  ]);

  const balanceOf = (row: { _sum: { quotedAmount: number | null; amountPaid: number | null } }) =>
    Math.max(0, (row._sum.quotedAmount ?? 0) - (row._sum.amountPaid ?? 0));
  const lostTotal = lost + expired;

  return {
    side,
    invoiced: { amount: invoiced._sum.quotedAmount ?? 0, orders: invoiced._count },
    payments: { amount: payments._sum.amount ?? 0, count: payments._count },
    open: { balance: balanceOf(open), overdue: balanceOf(overdue), orders: open._count },
    quotes: { total: quoted, won, lost: lostTotal, open: Math.max(0, quoted - won - lostTotal) },
    parties: parties.map((row) => {
      const invoicedAmount = row._sum.quotedAmount ?? 0;
      const paid = row._sum.amountPaid ?? 0;
      return {
        name: String((row as Record<string, unknown>)[partyField]),
        orders: row._count._all,
        invoiced: invoicedAmount,
        paid,
        balance: Math.max(0, invoicedAmount - paid),
      };
    }),
    items: items.map((row) => ({ name: row.name, unit: row.unit, quantity: Number(row.quantity), value: Number(row.value ?? 0) })),
  };
}

/** Invoiced orders of one side in the period, newest first, for the CSV download. */
export function invoicedOrders(t: Tenant, side: Side, since: Date) {
  const me = side === "seller" ? { sellerOrgId: t.org.id } : { buyerOrgId: t.org.id };
  return t.db.tradeOrder.findMany({
    where: { ...me, ...LIVE, invoicedAt: { gte: since } },
    orderBy: { invoicedAt: "desc" },
    take: 5000,
    select: {
      inquiryNo: true,
      invoiceNo: true,
      poNumber: true,
      sellerName: true,
      buyerName: true,
      status: true,
      paymentTerms: true,
      creditDays: true,
      invoicedAt: true,
      dueOn: true,
      quotedAmount: true,
      amountPaid: true,
      validUntil: true,
    },
  });
}
