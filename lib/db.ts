import { PrismaClient } from "@prisma/client";

/**
 * Database clients.
 * - `db`: the app's connection (role parallax_app). Use it for platform tables (Organization, User,
 *   DemoRequest…). Tenant tables read through it return nothing: row-level security needs a
 *   business set, which only lib/tenant.ts does.
 * - `adminDb()`: the Parallax team's connection (role parallax_admin). It has no grants on
 *   tenant tables, so the admin area cannot read a business's stock, quotes or invoices.
 *
 * Sensitive fields (bank details, TPIN, patient and contact details, private order notes) are
 * protected by access control: these roles, row-level security and lib/tenant.ts. They are not
 * encrypted field by field (removed 9 Dec 2026; see docs/backlog.md for bringing it back).
 */

const log: ("error" | "warn")[] = process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

const globalForPrisma = globalThis as unknown as { prismaBase?: PrismaClient; prismaAdmin?: PrismaClient };

/** The app connection. lib/tenant.ts builds each business's client on it. */
export const base = globalForPrisma.prismaBase ?? new PrismaClient({ log });
if (process.env.NODE_ENV !== "production") globalForPrisma.prismaBase = base;

export const db = base;
export type Db = typeof db;

let admin: PrismaClient | null = null;
export function adminDb() {
  if (admin) return admin;
  const url = process.env.ADMIN_DATABASE_URL;
  if (!url) throw new Error("ADMIN_DATABASE_URL is not set. See .env.example.");
  admin = globalForPrisma.prismaAdmin ?? new PrismaClient({ log, datasourceUrl: url });
  if (process.env.NODE_ENV !== "production") globalForPrisma.prismaAdmin = admin;
  return admin;
}
