import { count, money, percentChange, signedPercent } from "./format";
import type { MonthPoint, OverviewData, Signal } from "./types";
import { SIGNAL_SPECS } from "./spec";

/** The figures the Signals list is worked out from: no extra queries. */
export type SignalFigures = Pick<OverviewData, "monthly" | "totals" | "regions" | "creditRatings">;

const SPEC = Object.fromEntries(SIGNAL_SPECS.map((spec) => [spec.id, spec]));

/** Percentages in signal text: one decimal, no sign. */
function pct(value: number): string {
  return Math.abs(value).toFixed(1);
}

function capitalizeWords(text: string): string {
  return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function isFiniteNumber(value: number): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

/** First vs last of the latest 12 monthly points, as a % change; null if there aren't two points. */
function change12(monthly: MonthPoint[], pick: (point: MonthPoint) => number): number | null {
  const window = monthly.slice(-12);
  if (window.length < 2) return null;
  const first = pick(window[0]);
  const last = pick(window[window.length - 1]);
  if (!isFiniteNumber(first) || !isFiniteNumber(last) || first === 0) return null;
  return percentChange(first, last);
}

/** SIG-01 · Credit risk: share of customers in the lowest credit rating. */
function creditRisk({ creditRatings, totals }: SignalFigures): Signal | null {
  const lowest = creditRatings[0];
  if (!lowest || !isFiniteNumber(lowest.customers) || !isFiniteNumber(totals.customers) || totals.customers <= 0) {
    return null;
  }
  const share = (lowest.customers / totals.customers) * 100;
  const label = capitalizeWords(lowest.rating);
  return {
    id: "SIG-01",
    tone: share >= 5 ? "critical" : share >= 2 ? "warning" : "good",
    title: `${count(lowest.customers)} customers rated ${label}`,
    detail: `${pct(share)}% of the customer base sits in the lowest credit rating.`,
    area: SPEC["SIG-01"].area,
    question: `How many customers have a ${label} credit rating ('${lowest.value}' in the data), by customer region and age group?`,
  };
}

/** SIG-02 · Current account momentum: checking vs savings over 12 months. */
function currentAccountMomentum({ monthly }: SignalFigures): Signal | null {
  const checking = change12(monthly, (point) => point.checking);
  const savings = change12(monthly, (point) => point.savings);
  if (checking === null || savings === null) return null;

  const title =
    Math.abs(checking) <= 2
      ? "Checking balances flat over 12 months"
      : `Checking balances ${checking >= 0 ? "up" : "down"} ${pct(checking)}% in 12 months`;
  let detail = `${checking >= 0 ? "Up" : "Down"} ${pct(checking)}% while savings ${savings >= 0 ? "grew" : "fell"} ${pct(savings)}%.`;
  if (savings > 0 && savings - checking >= 5) detail += " Cash is moving into savings.";

  return {
    id: "SIG-02",
    tone: checking >= 2 ? "good" : "warning",
    title,
    detail,
    area: SPEC["SIG-02"].area,
    question: SPEC["SIG-02"].question,
  };
}

const BALANCE_TYPES = [
  { key: "savings", type: "savings", name: "savings", area: "Savings" },
  { key: "checking", type: "checking", name: "checking", area: "Current accounts" },
  { key: "cards", type: "card", name: "cards", area: "Cards" },
] as const;

/** SIG-03 · Fastest-growing balance: the largest 12-month change of savings, checking and cards. */
function fastestGrowingBalance({ monthly }: SignalFigures): Signal | null {
  const ranked = BALANCE_TYPES.map((balance) => ({
    ...balance,
    change: change12(monthly, (point) => point[balance.key]),
  }));
  if (ranked.some((balance) => balance.change === null)) return null;
  const sorted = (ranked as ((typeof ranked)[number] & { change: number })[]).sort((a, b) => b.change - a.change);
  const [winner, runnerUp, last] = sorted;
  const Type = winner.type.charAt(0).toUpperCase() + winner.type.slice(1);

  return {
    id: "SIG-03",
    tone: winner.change > 0 ? "good" : "warning",
    title: `${Type} balances ${winner.change >= 0 ? "up" : "down"} ${pct(winner.change)}% in 12 months`,
    detail: `The fastest-growing balance type, ahead of ${runnerUp.name} (${signedPercent(runnerUp.change)}) and ${last.name} (${signedPercent(last.change)}).`,
    area: winner.area,
    question: `Which customer age groups grew their ${winner.type} balances the most over the last 12 months?`,
  };
}

/** SIG-04 · Deposit concentration: largest vs smallest region by deposits (always all regions). */
function depositConcentration({ regions }: SignalFigures): Signal | null {
  const deposits = regions
    .map((row) => ({ region: row.region, deposits: row.checking + row.savings }))
    .filter((row) => isFiniteNumber(row.deposits))
    .sort((a, b) => b.deposits - a.deposits);
  if (deposits.length < 2) return null;
  const largest = deposits[0];
  const smallest = deposits[deposits.length - 1];
  if (smallest.deposits <= 0) return null;

  return {
    id: "SIG-04",
    tone: "good",
    title: `${largest.region} holds the most deposits: ${money(largest.deposits)}`,
    detail: `${(largest.deposits / smallest.deposits).toFixed(1)} times the ${smallest.region} (${money(smallest.deposits)}), the smallest region.`,
    area: SPEC["SIG-04"].area,
    question: SPEC["SIG-04"].question,
  };
}

/**
 * Works out the Overview's Signals list (SIG-01 to SIG-04, in that order) from
 * figures already loaded. Pure: no queries, no clock. A signal whose figures
 * are missing is left out.
 */
export function buildSignals(figures: SignalFigures): Signal[] {
  return [creditRisk, currentAccountMomentum, fastestGrowingBalance, depositConcentration]
    .map((build) => build(figures))
    .filter((signal): signal is Signal => signal !== null);
}
