"use client";

import { PLANS, useUsage } from "./plans";

/**
 * Scout's question allowance, above a chat's input (only while metering is on).
 * `compact` drops the plan name from the label, for narrow spots (the plan badge shows it).
 */
export default function UsageMeter({
  onPlans,
  className = "",
  compact = false,
}: {
  onPlans: () => void;
  className?: string;
  compact?: boolean;
}) {
  const usage = useUsage();
  if (!usage.enabled) return null;
  const plan = PLANS[usage.plan];
  const unlimited = plan.questions === null;
  const left = Math.max(0, usage.total - usage.used);
  const pct = unlimited ? 0 : Math.min(100, (usage.used / Math.max(1, usage.total)) * 100);
  const tone = unlimited ? "ok" : left === 0 ? "out" : left <= Math.max(10, usage.total * 0.02) ? "low" : "ok";

  return (
    <div className={`flex items-center gap-3 text-xs ${className}`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate font-semibold text-muted">
            Scout questions{compact ? "" : ` · ${plan.name}`}
          </span>
          <span
            className={`shrink-0 tabular-nums font-bold ${
              tone === "out" ? "text-loss" : tone === "low" ? "text-amber-700" : "text-ink"
            }`}
          >
            {unlimited
              ? "Unlimited"
              : left === 0
                ? "None left this month"
                : `${left.toLocaleString("en-GB")} left this month`}
          </span>
        </div>
        {!unlimited && (
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface" aria-hidden="true">
            <span
              className={`block h-full rounded-full ${
                tone === "out" ? "bg-loss" : tone === "low" ? "bg-amber-500" : "bg-brand-600"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
      {plan.id !== "enterprise" && (
        <button
          type="button"
          onClick={onPlans}
          className={`shrink-0 rounded-md px-2.5 py-1 font-bold transition-colors ${
            tone === "out"
              ? "bg-brand-700 text-white hover:bg-brand-800"
              : "text-brand-700 ring-1 ring-line hover:bg-brand-50 hover:text-brand-900"
          }`}
        >
          {left === 0 ? "Upgrade" : "Plans"}
        </button>
      )}
    </div>
  );
}
