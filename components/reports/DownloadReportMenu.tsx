"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Download report" with a menu: CSV and Excel download files; PDF opens the printable report
 * (same letterhead as the other documents) with the print dialog, where it is saved as PDF.
 */
export function DownloadReportMenu({ side, period }: { side: "seller" | "buyer"; period: string }) {
  const [open, setOpen] = useState(false);
  // Open towards whichever side has room (the button sits at the right on wide screens, at the left on narrow ones).
  const [alignRight, setAlignRight] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const slug = side === "seller" ? "selling" : "buying";
  const file = (format: string) => `/api/reports/trade?side=${side}&period=${period}&format=${format}`;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const options = [
    { label: "CSV", hint: "Orders, for any spreadsheet", href: file("csv"), icon: FileText, download: true },
    { label: "PDF", hint: "Printable, with your letterhead", href: `/documents/reports/${slug}?period=${period}&print=1`, icon: Printer, download: false },
    { label: "Excel", hint: "Summary and orders sheets", href: file("xlsx"), icon: FileSpreadsheet, download: true },
  ];

  return (
    <div ref={root} className="relative">
      <button type="button" className="btn btn-ghost" aria-haspopup="menu" aria-expanded={open} onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setAlignRight(box.left + 256 > window.innerWidth - 16);
          setOpen((v) => !v);
        }}>
        <Download className="h-4 w-4" />
        Download report
        <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open ? (
        <div role="menu" className={cn("absolute z-30 mt-1 w-64", alignRight ? "right-0" : "left-0", " overflow-hidden rounded-xl border border-pine-900/10 bg-white py-1 shadow-panel")}>
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <a
                key={option.label}
                role="menuitem"
                href={option.href}
                {...(option.download ? { download: true } : { target: "_blank", rel: "noreferrer" })}
                onClick={() => setOpen(false)}
                className="flex items-start gap-3 px-3 py-2 text-sm transition hover:bg-sage-100 focus:bg-sage-100 focus:outline-none"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-pine-700" aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-pine-900">{option.label}</span>
                  <span className="block text-xs text-ink/60">{option.hint}</span>
                </span>
              </a>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
