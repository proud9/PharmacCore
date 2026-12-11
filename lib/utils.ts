import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function money(value: number, currency = "ZMW") {
  const locale = currency === "ZMW" ? "en-ZM" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function ref(prefix: string) {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

/**
 * An item's name with its strength, e.g. "Paracetamol 500 mg". The strength is left out when the
 * name already has it ("Metformin 500 mg tablets" + "500mg"), ignoring case and spaces.
 */
export function itemLabel(name: string, strength?: string | null) {
  const s = strength?.trim();
  if (!s) return name;
  const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");
  return squash(name).includes(squash(s)) ? name : `${name} ${s}`;
}

export function stockOf(batches: { quantity: number }[]) {
  return batches.reduce((sum, batch) => sum + batch.quantity, 0);
}

export { ROLES, ROLE_LABEL, homePath, type Role } from "./capabilities";
