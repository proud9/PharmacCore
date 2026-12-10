import { base } from "@/lib/db";

/**
 * Sign-in rate limit, kept in the LoginAttempt table so every server shares one count and a restart
 * doesn't reset it. One statement counts the attempt and starts a new window when the old one has
 * passed, so two servers can't both let the same attempt through. Times are UTC, as Prisma stores them.
 */
export async function tooMany(key: string, limit: number, windowMs: number) {
  const rows = await base.$queryRaw<{ count: number }[]>`
    INSERT INTO "LoginAttempt" ("key", "count", "resetAt")
    VALUES (${key}, 1, (now() AT TIME ZONE 'UTC') + ${windowMs}::int * interval '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "LoginAttempt"."resetAt" < (now() AT TIME ZONE 'UTC') THEN 1 ELSE "LoginAttempt"."count" + 1 END,
      "resetAt" = CASE WHEN "LoginAttempt"."resetAt" < (now() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "LoginAttempt"."resetAt" END
    RETURNING "count"`;
  // Old windows are cleared now and then; an expired row is only ever restarted, never counted.
  if (Math.random() < 0.02) {
    await base.$executeRaw`DELETE FROM "LoginAttempt" WHERE "resetAt" < (now() AT TIME ZONE 'UTC')`;
  }
  return rows[0].count > limit;
}

/** Forget a key's attempts (after a successful sign-in, so the person starts with a clean count). */
export async function clearAttempts(key: string) {
  await base.$executeRaw`DELETE FROM "LoginAttempt" WHERE "key" = ${key}`;
}

/** The caller's address. Behind a proxy, the proxy must set X-Forwarded-For (and strip any the client sent). */
export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}
