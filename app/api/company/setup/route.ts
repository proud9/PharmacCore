import { NextResponse } from "next/server";
import { z } from "zod";
import { apiTenant } from "@/lib/tenant";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

/**
 * Marks the welcome steps as finished (or skipped), so sign-in goes straight to Home from now on.
 * Anything skipped stays on Home's "Finish setting up" card and on Business details.
 */
const schema = z.object({ outcome: z.enum(["FINISHED", "SKIPPED"]) });

export async function POST(request: Request) {
  const auth = await apiTenant(undefined, { write: false });
  if (!auth.ok) return auth.response;
  const { t } = auth;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say whether set-up was finished or skipped." }, { status: 400 });
  await db.organization.update({ where: { id: t.org.id }, data: { setupDoneAt: new Date() }, select: { id: true } });
  await audit(t, { action: parsed.data.outcome === "FINISHED" ? "SETUP_FINISHED" : "SETUP_SKIPPED", entity: "Organization", entityId: t.org.id });
  return NextResponse.json({ ok: true, home: "/dashboard" });
}
