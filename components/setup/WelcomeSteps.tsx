"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ImagePlus } from "lucide-react";
import { PAYMENT_TERMS, PAYMENT_TERMS_LABEL } from "@/lib/trade";
import { BANK_DETAILS_NOTE } from "@/lib/bank-note";
import { cn } from "@/lib/utils";

export type WelcomeDetails = {
  orgId: string;
  name: string;
  town: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  licenceNo: string;
  tpin: string;
  hasLogo: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  bankBranch: string;
  swiftCode: string;
  defaultPaymentTerms: string;
  creditDays: number;
  listed: boolean;
};

export type NextStep = { href: string; title: string; text: string };

type StepKey = "details" | "logo" | "bank" | "start";
const STEP_TITLE: Record<StepKey, string> = {
  details: "Business details",
  logo: "Logo",
  bank: "Bank and payment terms",
  start: "Get started",
};

/**
 * The welcome steps after sign-up: details, logo, bank and payment terms (sellers), then the
 * directory listing and where to go next. Each step saves through the same API as Business details
 * and can be skipped; "Finish" (or "Skip set-up") records it, and sign-in goes to Home after that.
 */
export function WelcomeSteps({ details, sells, issues, nextSteps }: { details: WelcomeDetails; sells: boolean; issues: string; nextSteps: NextStep[] }) {
  const router = useRouter();
  const steps: StepKey[] = sells ? ["details", "logo", "bank", "start"] : ["details", "logo", "start"];
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({ logo: details.hasLogo });
  const [values, setValues] = useState(details);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [logoVersion, setLogoVersion] = useState(0);
  const step = steps[index];

  async function save(body: Record<string, unknown>) {
    setSaving(true);
    setError("");
    const response = await fetch("/api/company", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: values.name, ...body }),
    });
    const data = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setError(data.error ?? "Could not save. Try again.");
      return false;
    }
    return true;
  }

  function next() {
    setError("");
    setIndex((i) => Math.min(i + 1, steps.length - 1));
  }

  async function finish(outcome: "FINISHED" | "SKIPPED") {
    setSaving(true);
    const response = await fetch("/api/company/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome }),
    });
    setSaving(false);
    if (!response.ok) {
      setError("Could not finish set-up. Try again.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function onDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    if (await save(form)) {
      setValues((v) => ({ ...v, ...form }));
      setDone((d) => ({ ...d, details: true }));
      next();
    }
  }

  async function onLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/company/logo", { method: "POST", body: new FormData(event.currentTarget) });
    const data = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setError(data.error ?? "Could not upload the logo.");
      return;
    }
    setLogoVersion((n) => n + 1);
    setDone((d) => ({ ...d, logo: true }));
  }

  async function onBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    const body = { ...form, creditDays: Number(form.creditDays) || 0 };
    if (await save(body)) {
      setValues((v) => ({ ...v, ...form, creditDays: body.creditDays }));
      setDone((d) => ({ ...d, bank: true }));
      next();
    }
  }

  async function onStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const listed = new FormData(event.currentTarget).get("listed") === "on";
    if (await save({ listed })) await finish("FINISHED");
  }

  const field = (name: keyof WelcomeDetails, label: string, props: Record<string, unknown> = {}) => (
    <div>
      <label htmlFor={`w-${name}`}>{label}</label>
      <input id={`w-${name}`} name={name} defaultValue={String(values[name] ?? "")} {...props} />
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-3xl">
      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Set-up steps">
        {steps.map((key, i) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition",
                i === index ? "border-pine-800 bg-pine-800 text-white" : "border-pine-900/15 bg-white text-ink/70 hover:border-pine-700/40",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                  i === index ? "bg-white/20" : done[key] ? "bg-dispensary text-white" : "bg-shelf text-pine-700",
                )}
              >
                {done[key] && i !== index ? <Check className="h-3 w-3" aria-hidden="true" /> : i + 1}
              </span>
              {STEP_TITLE[key]}
            </button>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-pine-900/10 bg-white p-6 shadow-panel">
        {step === "details" ? (
          <Step title="Your business details" text="They head every document you issue. Fill in what you have; you can change any of it later in Business details.">
            <form onSubmit={onDetails} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">{field("name", "Business name", { required: true, maxLength: 150 })}</div>
              {field("town", "Town")}
              {field("phone", "Phone")}
              <div className="sm:col-span-2">{field("address", "Address")}</div>
              {field("email", "Email", { type: "email" })}
              {field("website", "Website")}
              {field("licenceNo", "Licence number")}
              {field("tpin", "TPIN")}
              <Buttons saving={saving} onSkip={next} />
            </form>
          </Step>
        ) : null}

        {step === "logo" ? (
          <Step title="Your logo" text={`It prints at the top of ${issues}. PNG, JPG or WebP, up to 1.5 MB.`}>
            <form onSubmit={onLogo} className="space-y-4">
              <div className="flex items-center gap-4">
                {done.logo ? (
                  <img src={`/api/company/logo?org=${details.orgId}&v=${logoVersion}`} alt="Your logo" className="h-20 w-20 rounded-xl border border-rule bg-white object-contain" />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-rule bg-shelf text-foil">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
                <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" required aria-label="Logo file" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button className="btn btn-ghost" disabled={saving}>
                  {saving ? "Uploading…" : done.logo ? "Upload a different logo" : "Upload logo"}
                </button>
                <button type="button" className="btn btn-primary" onClick={next}>
                  {done.logo ? "Continue" : "Skip this step"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </Step>
        ) : null}

        {step === "bank" ? (
          <Step title="Bank details and payment terms" text="Your bank details print on invoices so customers know where to pay you. The payment terms are your default for new customers.">
            <p className="mb-4 rounded-xl bg-dispensary-soft p-3 text-sm text-pine-800">{BANK_DETAILS_NOTE}</p>
            <form onSubmit={onBank} className="grid gap-3 sm:grid-cols-2">
              {field("bankName", "Bank")}
              {field("accountName", "Account name")}
              {field("accountNumber", "Account number")}
              {field("bankBranch", "Branch")}
              {field("swiftCode", "SWIFT code")}
              <div />
              <div>
                <label htmlFor="w-terms">How customers pay</label>
                <select id="w-terms" name="defaultPaymentTerms" defaultValue={values.defaultPaymentTerms}>
                  {PAYMENT_TERMS.map((terms) => (
                    <option key={terms} value={terms}>
                      {PAYMENT_TERMS_LABEL[terms]}
                    </option>
                  ))}
                </select>
              </div>
              {field("creditDays", "Credit days", { type: "number", min: 0, max: 365 })}
              <Buttons saving={saving} onSkip={next} />
            </form>
          </Step>
        ) : null}

        {step === "start" ? (
          <Step title="Get started" text="Last choice, then you're in.">
            <form onSubmit={onStart} className="space-y-5">
              <label className="flex items-start gap-2 text-sm font-normal normal-case tracking-normal text-ink">
                <input type="checkbox" name="listed" defaultChecked={values.listed} className="mt-1 w-auto" />
                <span>
                  <span className="font-semibold text-pine-900">Show {values.name} in Find businesses</span>
                  <span className="block text-ink/70">
                    Other businesses see only your name, type and town there, and can ask to connect.
                    {sells ? "" : " Buyers don't need to be listed: you can ask your suppliers to connect yourself."}
                  </span>
                </span>
              </label>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-pine-700/70">What to do next</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {nextSteps.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="block h-full rounded-xl border border-rule p-3 transition hover:border-pine-700/40 hover:bg-shelf">
                        <span className="flex items-center justify-between font-semibold text-pine-900">
                          {item.title}
                          <ArrowRight className="h-4 w-4 text-pine-700" aria-hidden="true" />
                        </span>
                        <span className="mt-0.5 block text-sm text-ink/70">{item.text}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Finishing…" : "Finish and go to Home"}
              </button>
            </form>
          </Step>
        ) : null}

        {error ? <p className="mt-3 text-sm text-rust">{error}</p> : null}
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        {index > 0 ? (
          <button type="button" className="text-pine-700 underline-offset-2 hover:underline" onClick={() => setIndex((i) => i - 1)}>
            Back
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="text-ink/60 underline-offset-2 hover:text-pine-900 hover:underline" onClick={() => finish("SKIPPED")} disabled={saving}>
          Skip set-up for now
        </button>
      </div>
    </div>
  );
}

function Step({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-display text-xl text-pine-900">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-ink/70">{text}</p>
      {children}
    </div>
  );
}

function Buttons({ saving, onSkip }: { saving: boolean; onSkip: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 sm:col-span-2">
      <button className="btn btn-primary" disabled={saving}>
        {saving ? "Saving…" : "Save and continue"}
        <ArrowRight className="h-4 w-4" />
      </button>
      <button type="button" className="btn btn-ghost" onClick={onSkip}>
        Skip this step
      </button>
    </div>
  );
}
