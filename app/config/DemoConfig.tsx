"use client";

import type { ReactNode } from "react";
import { CheckIcon, LockIcon } from "../components/icons";
import {
  ACCOUNT_DEFAULTS,
  accountStore,
  applyPlan,
  FEATURE_ORDER,
  FEATURES,
  formatQuestions,
  gatingStore,
  gbp,
  PLAN_ORDER,
  PLANS,
  planHasFeature,
  usageStore,
  useAccount,
  useGating,
  useUsage,
  type Account,
  type PlanId,
} from "../components/plans/plans";
import { useUpgrade } from "../components/plans/UpgradeProvider";

const count = (value: string) => {
  const n = Number(value);
  return value.trim() === "" || Number.isNaN(n) || n < 0 ? null : Math.floor(n);
};

const INPUT =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-surface disabled:text-muted";
const OUTLINE =
  "rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold text-brand-800 transition-colors hover:border-brand-300 hover:bg-brand-50";

export default function DemoConfig() {
  const { open } = useUpgrade();
  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <MeteringCard />
      <FeaturesCard />
      <AccountCard />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line px-5 py-4">
        <p className="text-sm text-muted">
          Preview the upgrade flow as the client sees it, or put every setting back as it was.
        </p>
        <div className="flex gap-2">
          <button type="button" className={OUTLINE} onClick={() => open()}>
            Open plans
          </button>
          <button type="button" className={OUTLINE} onClick={() => open({ kind: "limit" })}>
            Open at the limit
          </button>
          <button
            type="button"
            className={OUTLINE}
            onClick={() => {
              usageStore.reset();
              gatingStore.reset();
              accountStore.reset();
            }}
          >
            Reset everything
          </button>
        </div>
      </div>
    </section>
  );
}

function Card({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">{title}</h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        {aside}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2.5 text-sm font-bold text-ink"
    >
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-brand-600" : "bg-line"}`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </span>
      {label}: {checked ? "On" : "Off"}
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-muted">{label}</span>
      {children}
    </label>
  );
}

function MeteringCard() {
  const usage = useUsage();
  const plan = PLANS[usage.plan];
  const unlimited = plan.questions === null;
  const left = Math.max(0, usage.total - usage.used);
  const pct = unlimited ? 0 : Math.min(100, (usage.used / Math.max(1, usage.total)) * 100);

  return (
    <Card
      title="Pricing plan & Scout metering"
      description="Each question to Scout (the chat drawer and Bankalytics AI) uses one from the plan’s monthly allowance. At the limit, Scout stops answering and the upgrade flow opens."
      aside={<Toggle checked={usage.enabled} onChange={(enabled) => usageStore.set({ enabled })} label="Metering" />}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Current plan">
          <select className={INPUT} value={usage.plan} onChange={(event) => applyPlan(event.target.value as PlanId)}>
            {PLAN_ORDER.map((id) => (
              <option key={id} value={id}>
                {PLANS[id].name} · {formatQuestions(PLANS[id].questions)} questions ·{" "}
                {PLANS[id].monthly === null ? "custom" : `${gbp(PLANS[id].monthly!, false)}/mo`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Questions used this month">
          <input
            type="number"
            min={0}
            className={INPUT}
            value={usage.used}
            onChange={(event) => {
              const n = count(event.target.value);
              if (n !== null) usageStore.set({ used: n });
            }}
          />
        </Field>
        <Field label="Questions in plan">
          <input
            type="number"
            min={0}
            className={INPUT}
            value={unlimited ? "" : usage.total}
            placeholder="Unlimited"
            disabled={unlimited}
            onChange={(event) => {
              const n = count(event.target.value);
              if (n !== null) usageStore.set({ total: n });
            }}
          />
        </Field>
      </div>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <span
          className={`block h-full rounded-full ${left === 0 && !unlimited ? "bg-loss" : "bg-brand-600"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {unlimited
            ? `${usage.used.toLocaleString("en-GB")} used · unlimited on ${plan.name}`
            : `${usage.used.toLocaleString("en-GB")} of ${usage.total.toLocaleString("en-GB")} used · ${left.toLocaleString("en-GB")} left`}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={OUTLINE} onClick={() => usageStore.set((u) => ({ used: Math.max(0, u.total - 1) }))}>
            One left
          </button>
          <button type="button" className={OUTLINE} onClick={() => usageStore.set((u) => ({ used: u.total }))}>
            At limit
          </button>
          <button type="button" className={OUTLINE} onClick={() => usageStore.set({ used: 0 })}>
            New month
          </button>
          <button type="button" className={OUTLINE} onClick={() => usageStore.reset()}>
            Reset to defaults
          </button>
        </div>
      </div>
    </Card>
  );
}

function FeaturesCard() {
  const gating = useGating();
  const { plan: current } = useUsage();
  return (
    <Card
      title="Plan features"
      description="Liveboard features follow the client’s plan. Features a plan doesn’t include are greyed out in the Liveboard menus, and the toolbar’s own buttons show a lock that opens the upgrade flow. Turn this off to give every plan every feature."
      aside={<Toggle checked={gating} onChange={(enabled) => gatingStore.set({ enabled })} label="Gating" />}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th className="py-2 pr-4 font-bold">Feature</th>
              {PLAN_ORDER.map((id) => (
                <th
                  key={id}
                  className={`px-3 py-2 text-center font-bold ${id === current ? "text-brand-800" : ""}`}
                >
                  {PLANS[id].name}
                  {id === current && <span className="ml-1 font-normal">(current)</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FEATURE_ORDER.map((feature) => (
              <tr key={feature} className="border-b border-line/70 last:border-0">
                <td className="py-2.5 pr-4">
                  <span className="font-semibold text-ink">{FEATURES[feature].name}</span>
                  <span className="mt-0.5 block text-xs text-muted">{FEATURES[feature].blurb}</span>
                </td>
                {PLAN_ORDER.map((id) => {
                  const included = planHasFeature(id, feature, gating);
                  return (
                    <td key={id} className={`px-3 text-center ${id === current ? "bg-brand-50/60" : ""}`}>
                      {included ? (
                        <CheckIcon className="mx-auto size-4 text-brand-600" aria-label="Included" />
                      ) : (
                        <LockIcon className="mx-auto size-4 text-muted/60" aria-label="Locked" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function AccountCard() {
  const account = useAccount();
  const field = (key: keyof Account, label: string, type = "text") => (
    <Field label={label}>
      <input
        type={type}
        className={INPUT}
        value={account[key]}
        onChange={(event) => accountStore.set({ [key]: event.target.value })}
      />
    </Field>
  );
  return (
    <Card
      title="Client account & relationship manager"
      description="Shown in the upgrade flow: the business client, the current account the plan is billed to, and the relationship manager they can book a plan review with."
      aside={
        <button type="button" className={OUTLINE} onClick={() => accountStore.set(ACCOUNT_DEFAULTS)}>
          Reset to defaults
        </button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {field("company", "Client company")}
        {field("accountEnding", "Business current account (last 4 digits)")}
        {field("repName", "Relationship manager")}
        {field("repTitle", "Their title")}
        {field("repEmail", "Their email", "email")}
      </div>
    </Card>
  );
}
