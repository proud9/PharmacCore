/**
 * Turns field-encrypted values (`enc:1:…`, written before 9 Dec 2026) back into plain text.
 * Parallax now protects these fields with access control only (row-level security, the per-business
 * data layer and the team's separate database role); see docs/backlog.md for bringing encryption back.
 *
 *   npx tsx scripts/decrypt-fields.ts --dry-run      count what would change in the .env database
 *   npx tsx scripts/decrypt-fields.ts                convert it
 *   npx tsx scripts/decrypt-fields.ts --demo         the LAN demo's database (parallax_demo)
 *
 * Needs the DATA_KEY the values were written with. Runs as the database owner (DIRECT_URL), so
 * row-level security doesn't hide any rows. Safe to run again: plain values are left alone.
 */
import { createDecipheriv } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { envForDatabase, loadEnv } from "./db";

const COLUMNS: Record<string, string[]> = {
  Organization: ["licenceNo", "tpin", "bankName", "accountName", "accountNumber", "bankBranch", "swiftCode"],
  Contact: ["phone", "email", "tpin", "notes"],
  Patient: ["dateOfBirth", "phone", "email", "address", "allergies", "insurance", "notes"],
  TradeOrder: ["sellerNotes", "buyerNotes"],
};
const PREFIX = "enc:1:";

function decrypt(value: string, key: Buffer) {
  const [iv, tag, data] = value.slice(PREFIX.length).split(":");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

async function main() {
  loadEnv();
  const demo = process.argv.includes("--demo");
  const dryRun = process.argv.includes("--dry-run");
  const env = demo ? envForDatabase("parallax_demo") : process.env;
  const raw = process.env.DATA_KEY;
  const key = raw ? Buffer.from(raw, "base64") : null;
  const db = new PrismaClient({ datasourceUrl: env.DIRECT_URL });
  const where = new URL(env.DIRECT_URL!).pathname.slice(1);
  console.log(`${dryRun ? "Checking" : "Converting"} database ${where}`);

  let total = 0;
  let failed = 0;
  try {
    try {
      await db.$queryRawUnsafe("SELECT 1");
    } catch (error) {
      if (String(error).includes("does not exist")) {
        console.log("That database doesn't exist yet: nothing to convert.");
        return;
      }
      throw error;
    }
    for (const [table, columns] of Object.entries(COLUMNS)) {
      for (const column of columns) {
        const rows = await db.$queryRawUnsafe<{ id: string; value: string }[]>(
          `SELECT "id", "${column}" AS "value" FROM "${table}" WHERE "${column}" LIKE '${PREFIX}%'`,
        );
        if (!rows.length) continue;
        if (!key || key.length !== 32) throw new Error("DATA_KEY (32 bytes, base64) is needed to read the encrypted values. Check .env.");
        let done = 0;
        for (const row of rows) {
          let plain: string;
          try {
            plain = decrypt(row.value, key);
          } catch {
            failed++;
            console.warn(`  ! ${table}.${column} ${row.id}: can't be decrypted with this DATA_KEY; left as it is`);
            continue;
          }
          if (!dryRun) await db.$executeRawUnsafe(`UPDATE "${table}" SET "${column}" = $1 WHERE "id" = $2`, plain, row.id);
          done++;
        }
        total += done;
        console.log(`  ${table}.${column}: ${done} value${done === 1 ? "" : "s"}${dryRun ? " to convert" : " converted"}`);
      }
    }
    console.log(total ? `${dryRun ? "Would convert" : "Converted"} ${total} value${total === 1 ? "" : "s"}.` : "Nothing encrypted: already plain.");
    if (failed) {
      console.log(`${failed} value${failed === 1 ? "" : "s"} could not be read with this key and were left encrypted.`);
      process.exitCode = 1;
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
