# Backlog

Open work left after the multi-business rebuild, guides and billing (26 Nov 2026). The trade report was done on 3 Dec 2026; field encryption was removed on 9 Dec 2026 and is planned for after the move to a server; the welcome steps after sign-up and the shared sign-in limit were done on 10 Dec 2026. Each item is
self-contained enough to start in a fresh session: read CLAUDE.md and DESIGN.md first. Nothing here
is a known bug; the test suite (`npm test -- --build`) is green.

## Planned, not built

### 1. Field encryption (after the move to a server and domain)
**When:** once Parallax runs on its own server with a domain. **Launch blocker:** the user-facing
wording below already says these fields are encrypted, so this must be done before real businesses
sign up (or the wording changed).

**Where it stands:** removed on 9 Dec 2026. Sensitive fields are protected by access control only:
row-level security, `lib/tenant.ts`, and the team's database role, which can't SELECT business bank,
TPIN or licence columns. `scripts/decrypt-fields.ts` turned existing values back into plain text.
The old single-key code (`lib/crypto.ts`, `withCrypto` in `lib/db.ts`) is in git history before that date.

**Fields to encrypt** (as before): `Organization` licenceNo, tpin, bankName, accountName,
accountNumber, bankBranch, swiftCode; `Contact` phone, email, tpin, notes; `Patient` dateOfBirth,
phone, email, address, allergies, insurance, notes; `TradeOrder` sellerNotes, buyerNotes.

**Wording that promises it** (left in place on purpose, 10 Dec 2026):
- `app/privacy/page.tsx` ("How it is protected")
- `app/page.tsx` (landing, sign-up section)
- `components/guide/BusinessGuide.tsx` (getting started, patients, private contacts, privacy)
- `docs/demo/README.md` (Acts 1 and 8)

**How to build it:**
- Keys in a key service (AWS KMS, Google Cloud KMS or HashiCorp Vault, matching the host), not one key in
  `.env`. That gives per-business keys, rotation, recovery and an audit trail of key use, and deleting a
  business's key makes its data unreadable.
- Envelope encryption: one data key per business, wrapped by the service; cache unwrapped keys in memory
  for a short time. Store values as `enc:2:<orgId>:<iv>:<tag>:<data>`.
- Fail gently: a value that can't be decrypted shows as "Unreadable" and is logged. It must never take
  a page down, as the old version did when the key was missing. Check the key service at startup.
- A migration script that encrypts the existing plain values, with `--dry-run`.
- Tests: values stored encrypted, two businesses' keys differ, an unreadable value doesn't break the
  page, `rls-check.ts` still passes.
- Until it ships: keep the database on an encrypted disk and encrypt backups. Patient health details
  are sensitive personal data under Zambia's Data Protection Act.

### 2. Online subscription payments
Planned in `docs/payment-integration.md`; needs a provider chosen and the user's go-ahead
(out of scope in CLAUDE.md until then).

## Known limitations

- **Sign-in limit trusts `X-Forwarded-For`** (`clientIp()` in `lib/rate-limit.ts`). The counts are in
  the database (`LoginAttempt`, shared by every server), but the per-address count reads the address from
  that header. When moving to the server, make sure the proxy sets it and drops any value the visitor sent;
  otherwise only the per-email limit holds.
- **Clean-ups run on page load**, not on a schedule:
  - `purgeDeletedOrgs()` runs when the team opens Businesses.
  - `purgeExpiredDeletions(t)` runs when a business opens Inventory.
  - Bell reminders are worked out when a business opens a page (`lib/reminders.ts`).
  - Fine for now. If a scheduler is added (cron calling an internal route), move all three there.
- **Email and SMS** are not sent; notifications and announcements are in-app only (planned to go out
  through the same records).
- **One login per business** (by design for now; `User.orgId` allows more later).

## Waiting on someone outside

- Real company contact details: `CONTACT` and `BILLING_DETAILS` in `lib/contact.ts` (placeholders show
  "to be added").
- Legal review of `/terms` and `/privacy`, including against Zambia's Data Protection Act 2021.

## Cosmetic

- Demo data repeats the strength in some item names ("Metformin 500 mg tablets 500 mg") because the seed's
  item names already include it. Either drop the strength from the seed names or from the line label.
