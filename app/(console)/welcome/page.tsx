import type { Metadata } from "next";
import { format } from "date-fns";
import { pageTenant } from "@/lib/tenant";
import { ROLE_LABEL, can } from "@/lib/capabilities";
import { pays, subscriptionState } from "@/lib/subscription";
import { PageHeader } from "@/components/PageHeader";
import { WelcomeSteps, type NextStep } from "@/components/setup/WelcomeSteps";

export const metadata: Metadata = { title: "Welcome · Parallax" };

/**
 * The welcome steps a new business sees after sign-up (and after a team-created account's first
 * password change): details, logo, bank and terms for sellers, then where to start. Can be
 * revisited; sign-in stops coming here once it is finished or skipped.
 */
export default async function WelcomePage() {
  const t = await pageTenant();
  const { org } = t;
  const sells = can(org.kind, "sell");
  const buys = can(org.kind, "buy");
  const issues = sells && buys ? "your quotations, invoices, delivery notes, inquiries and purchase orders" : sells ? "your quotations, invoices and delivery notes" : "your inquiries and purchase orders";

  const nextSteps: NextStep[] = [];
  if (can(org.kind, "catalog") && !can(org.kind, "inventory")) nextSteps.push({ href: "/items", title: "Add your items", text: "What you make or supply, as connected wholesalers will see it." });
  if (can(org.kind, "inventory")) nextSteps.push({ href: "/inventory", title: "Bring in your stock", text: "Add items one by one, or fill in the Excel template and upload it." });
  nextSteps.push({ href: "/directory", title: "Find businesses", text: sells && buys ? "Connect with your suppliers and customers." : sells ? "Connect with the businesses you sell to." : "Connect with the suppliers you buy from." });
  if (can(org.kind, "counter")) nextSteps.push({ href: "/pos", title: "Open the sales counter", text: "Sell to walk-in customers and patients from your stock." });
  if (pays(org.kind)) {
    const sub = subscriptionState(org.kind, org.subscription);
    nextSteps.push({
      href: "/billing",
      title: "Your free trial",
      text: sub.periodEnd ? `Runs until ${format(sub.periodEnd, "dd MMM yyyy")}. Billing shows how to subscribe.` : "Billing shows how to subscribe.",
    });
  }
  nextSteps.push({ href: "/guide", title: "Read the guide", text: "How Parallax works for you, step by step, with pictures." });

  return (
    <div>
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          eyebrow={`Welcome · ${ROLE_LABEL[org.kind]}`}
          title={`Let's set up ${org.name}`}
          description="A few short steps so your documents are complete and others can find you. Skip anything you don't have to hand; it all stays in Business details."
        />
      </div>
      <WelcomeSteps
        sells={sells}
        issues={issues}
        nextSteps={nextSteps}
        details={{
          orgId: org.id,
          name: org.name,
          town: org.town ?? "",
          address: org.address ?? "",
          phone: org.phone ?? "",
          email: org.email ?? "",
          website: org.website ?? "",
          licenceNo: org.licenceNo ?? "",
          tpin: org.tpin ?? "",
          hasLogo: Boolean(org.logoPath),
          bankName: org.bankName ?? "",
          accountName: org.accountName ?? "",
          accountNumber: org.accountNumber ?? "",
          bankBranch: org.bankBranch ?? "",
          swiftCode: org.swiftCode ?? "",
          defaultPaymentTerms: org.defaultPaymentTerms,
          creditDays: org.creditDays,
          listed: org.listed,
        }}
      />
    </div>
  );
}
