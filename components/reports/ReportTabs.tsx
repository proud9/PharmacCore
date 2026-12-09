import Link from "next/link";
import { can } from "@/lib/capabilities";
import { cn } from "@/lib/utils";

export type ReportKey = "selling" | "buying" | "counter";

/** The reports this account type has, as tabs. Nothing is shown when there is only one. */
export function reportTabs(kind: string) {
  const tabs: { key: ReportKey; href: string; label: string }[] = [];
  if (can(kind, "sell")) tabs.push({ key: "selling", href: "/reports/selling", label: "Selling" });
  if (can(kind, "buy")) tabs.push({ key: "buying", href: "/reports/buying", label: "Buying" });
  if (can(kind, "counter")) tabs.push({ key: "counter", href: "/reports/counter", label: "Sales counter" });
  return tabs;
}

export function ReportTabs({ kind, current }: { kind: string; current: ReportKey }) {
  const tabs = reportTabs(kind);
  if (tabs.length < 2) return null;
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="Reports">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={current === tab.key ? "page" : undefined}
          className={cn("btn", current === tab.key ? "btn-primary" : "btn-ghost")}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
