"use client";

import { useEffect } from "react";

/** Opens the print dialog once the page has loaded (used when a report is downloaded as PDF). */
export function AutoPrint() {
  useEffect(() => {
    const timer = setTimeout(() => window.print(), 600);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
