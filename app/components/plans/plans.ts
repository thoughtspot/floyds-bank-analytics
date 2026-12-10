"use client";

import { useCallback, useSyncExternalStore } from "react";
import { BANK_NAME, DEMO_USER } from "../brand";

/*
 * Data monetization: Floyds Bank sells Bankalytics to its business clients in
 * three pricing plans. A plan sets how many questions Scout answers a month and
 * which dashboard features are included (downloads, sharing, schedules…).
 *
 * Everything here is a demo: the plan, the question count and the account
 * team live in this browser's localStorage (synced across tabs) and are set on
 * the unlinked /config page. "Purchases" and "meetings" only change these
 * values; no payment details are kept or sent anywhere.
 */

// ---------------------------------------------------------------------------
// A small persisted store: localStorage-backed, synced across tabs, safe on
// the server (where it always reads its defaults) and when storage is blocked.
// ---------------------------------------------------------------------------

export type Store<T> = {
  get: () => T;
  getServer: () => T;
  set: (patch: Partial<T> | ((state: T) => Partial<T>)) => void;
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
};

function persistedStore<T extends object>(key: string, defaults: T): Store<T> {
  let state: T | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  const read = (): T => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<T>) } : defaults;
    } catch {
      return defaults;
    }
  };
  const get = (): T => (typeof window === "undefined" ? defaults : (state ??= read()));

  let listening = false;
  const listen = () => {
    if (listening || typeof window === "undefined") return;
    listening = true;
    window.addEventListener("storage", (event) => {
      if (event.key !== key) return;
      state = read();
      emit();
    });
  };

  return {
    get,
    getServer: () => defaults,
    set(patch) {
      const current = get();
      state = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // Private mode or blocked storage: keep it in memory for this page.
      }
      emit();
    },
    reset() {
      state = defaults;
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore: nothing was stored.
      }
      emit();
    },
    subscribe(listener) {
      listen();
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServer);
}

// ---------------------------------------------------------------------------
// Pricing plans
// ---------------------------------------------------------------------------

export type PlanId = "essentials" | "professional" | "enterprise";

export type Plan = {
  id: PlanId;
  name: string;
  /** Scout questions per billing month; null means unlimited. */
  questions: number | null;
  /** GBP per month excluding VAT, billed monthly; null means custom pricing. */
  monthly: number | null;
  /** GBP per month excluding VAT, billed annually. */
  annualMonthly: number | null;
  tagline: string;
  features: string[];
};

export const PLANS: Record<PlanId, Plan> = {
  essentials: {
    id: "essentials",
    name: "Essentials",
    questions: 500,
    monthly: 249,
    annualMonthly: 199,
    tagline: "For finance teams getting started with AI analytics",
    features: [
      "500 Scout questions a month",
      "Live dashboards on your accounts",
      "5 user seats",
      "Email support",
    ],
  },
  professional: {
    id: "professional",
    name: "Professional",
    questions: 2500,
    monthly: 749,
    annualMonthly: 599,
    tagline: "For growing businesses with several teams",
    features: [
      "2,500 Scout questions a month",
      "Priority answers from Scout",
      "25 user seats · single sign-on",
      "Business support line, 4-hour response",
    ],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    questions: null,
    monthly: null,
    annualMonthly: null,
    tagline: "For corporate clients with custom needs",
    features: [
      "Unlimited Scout questions",
      "Data residency & custom data models",
      "Unlimited seats · SSO & user provisioning",
      "Named relationship team & 99.9% SLA",
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ["essentials", "professional", "enterprise"];
export const planRank = (id: PlanId) => PLAN_ORDER.indexOf(id);

/** A plan as it reads in a sentence: "Professional plan". */
export const planLabel = (plan: Plan | PlanId) =>
  `${(typeof plan === "string" ? PLANS[plan] : plan).name} plan`;

export const formatQuestions = (n: number | null) =>
  n === null ? "Unlimited" : n.toLocaleString("en-GB");

export const gbp = (n: number, pence = true) =>
  n.toLocaleString("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: pence ? 2 : 0,
    maximumFractionDigits: pence ? 2 : 0,
  });

/** UK VAT on the subscription. */
export const VAT_RATE = 0.2;

// ---------------------------------------------------------------------------
// Plan features (gating)
// ---------------------------------------------------------------------------

/**
 * Dashboard features a plan unlocks, beyond Scout's question allowance.
 * Embedded Liveboards show a locked feature greyed out, and the portal's own
 * buttons for it show a lock and open the upgrade flow. actionPolicy.ts maps
 * each one to the analytics actions it controls.
 */
export type FeatureId = "export" | "share" | "schedule" | "alerts" | "sync" | "insights";

export const FEATURE_ORDER: FeatureId[] = ["export", "share", "schedule", "alerts", "sync", "insights"];

export const FEATURES: Record<
  FeatureId,
  { name: string; /** The name mid-sentence. */ phrase: string; blurb: string; plan: PlanId }
> = {
  export: {
    name: "PDF, Excel & CSV downloads",
    phrase: "PDF, Excel & CSV downloads",
    blurb: "Download any chart, or a whole Liveboard, for your board pack or your accountant.",
    plan: "professional",
  },
  share: {
    name: "Sharing with your team",
    phrase: "sharing with your team",
    blurb: "Share Liveboards and charts with colleagues across your business.",
    plan: "professional",
  },
  schedule: {
    name: "Scheduled reports",
    phrase: "scheduled reports",
    blurb: "Email a Liveboard to your finance team every morning, week or month end.",
    plan: "professional",
  },
  alerts: {
    name: "KPI alerts",
    phrase: "KPI alerts",
    blurb: "Get an email the moment a balance, spend or arrears figure crosses a threshold.",
    plan: "professional",
  },
  sync: {
    name: "Sync to Sheets, Slack & Teams",
    phrase: "sync to Sheets, Slack & Teams",
    blurb: "Keep Google Sheets, Slack and Microsoft Teams up to date with live results.",
    plan: "enterprise",
  },
  insights: {
    name: "Automated insights",
    phrase: "automated insights",
    blurb: "Have any chart analysed for you, with the outliers, trends and drivers behind it.",
    plan: "enterprise",
  },
};

/** Whether a plan includes a feature; always true when gating is off on /config. */
export const planHasFeature = (plan: PlanId, feature: FeatureId, gating = true) =>
  !gating || planRank(plan) >= planRank(FEATURES[feature].plan);

/** Off gives every plan every feature: the portal as it was before pricing plans. */
export const gatingStore = persistedStore<{ enabled: boolean }>("bankalytics.demo.gating", {
  enabled: true,
});
export const useGating = () => useStore(gatingStore).enabled;

// ---------------------------------------------------------------------------
// Scout usage (metering)
// ---------------------------------------------------------------------------

export type Usage = {
  enabled: boolean;
  used: number;
  /** Questions in the current plan's monthly allowance. */
  total: number;
  plan: PlanId;
};

/**
 * 494 of 500 used out of the box: the meter shows real usage running low, with
 * a few questions left before the upgrade flow. "One left" and "At limit" on
 * /config bring it up sooner.
 */
export const USAGE_DEFAULTS: Usage = { enabled: true, used: 494, total: 500, plan: "essentials" };

export const usageStore = persistedStore<Usage>("bankalytics.demo.usage", USAGE_DEFAULTS);
export const useUsage = () => useStore(usageStore);

export const limitReached = (usage: Usage) => usage.enabled && usage.used >= usage.total;

/** Questions left this month, or null when the plan or metering has no limit. */
export const questionsLeft = (usage: Usage) =>
  !usage.enabled || PLANS[usage.plan].questions === null
    ? null
    : Math.max(0, usage.total - usage.used);

/**
 * Counts one Scout question. Returns false, counting nothing, when the limit
 * is already reached; with metering off it always allows.
 */
export function consumeQuestion(): boolean {
  const usage = usageStore.get();
  if (!usage.enabled) return true;
  if (usage.used >= usage.total) return false;
  usageStore.set({ used: usage.used + 1 });
  return true;
}

/** Moves to a plan: its allowance applies straight away. */
export function applyPlan(plan: PlanId) {
  usageStore.set({ plan, total: PLANS[plan].questions ?? Number.MAX_SAFE_INTEGER });
}

/** Whether the current plan includes a feature. Stable until the plan or gating changes. */
export function useFeatureAccess() {
  const { plan } = useUsage();
  const gating = useGating();
  return useCallback((feature: FeatureId) => planHasFeature(plan, feature, gating), [plan, gating]);
}

/** First day of next month: when the allowance renews. */
export function renewalDate(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

// ---------------------------------------------------------------------------
// The client account and its relationship manager
// ---------------------------------------------------------------------------

export type Account = {
  company: string;
  /** Last four digits of the business current account the plan is billed to. */
  accountEnding: string;
  repName: string;
  repTitle: string;
  repEmail: string;
};

export const ACCOUNT_DEFAULTS: Account = {
  company: DEMO_USER.company,
  accountEnding: "4821",
  repName: "Priya Shah",
  repTitle: `Senior Relationship Manager, ${BANK_NAME} Business`,
  repEmail: "priya.shah@floydsbank.example",
};

export const accountStore = persistedStore<Account>("bankalytics.demo.account", ACCOUNT_DEFAULTS);
export const useAccount = () => useStore(accountStore);

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
