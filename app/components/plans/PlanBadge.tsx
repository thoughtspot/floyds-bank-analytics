"use client";

import { useEffect, useId, useRef, useState } from "react";
import { PRODUCT_NAME } from "../brand";
import { LockIcon } from "../icons";
import { useUpgrade } from "./UpgradeProvider";
import {
  FEATURE_ORDER,
  FEATURES,
  formatQuestions,
  PLANS,
  planLabel,
  useFeatureAccess,
  useUsage,
} from "./plans";

/**
 * The client's plan, beside the avatar in the header: a small tag with a
 * hairline of Scout usage along its foot. It opens a card with the usage, what
 * the plan leaves locked (each row opens the upgrade flow on that feature) and
 * a way to compare plans. A quiet place for the upsell, instead of a banner on
 * every page.
 */
export default function PlanBadge() {
  const usage = useUsage();
  const plan = PLANS[usage.plan];
  const has = useFeatureAccess();
  const { open } = useUpgrade();
  const [shown, setShown] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const cardId = useId();

  useEffect(() => {
    if (!shown) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setShown(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShown(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [shown]);

  const locked = FEATURE_ORDER.filter((feature) => !has(feature));
  const metered = usage.enabled && plan.questions !== null;
  const pct = metered ? Math.min(100, (usage.used / Math.max(1, usage.total)) * 100) : 0;
  const full = pct >= 100;
  const act = (run: () => void) => () => {
    setShown(false);
    run();
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={shown}
        aria-controls={cardId}
        aria-label={`${planLabel(plan)}${metered ? `, ${usage.used} of ${usage.total} Scout questions used` : ""}`}
        onClick={() => setShown((value) => !value)}
        className="relative flex items-center gap-1.5 overflow-hidden rounded-full border border-line bg-white py-1.5 pr-3 pl-2.5 text-xs font-bold text-brand-900 transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 aria-expanded:border-brand-300 aria-expanded:bg-brand-50"
      >
        {locked.length > 0 ? (
          <LockIcon className="size-3.5 text-muted" />
        ) : (
          <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
        )}
        {plan.name}
        {metered && (
          <span
            aria-hidden="true"
            className={`absolute bottom-0 left-0 h-0.5 ${full ? "bg-loss" : "bg-brand-500"}`}
            style={{ width: `${pct}%` }}
          />
        )}
      </button>

      {shown && (
        <div
          id={cardId}
          role="dialog"
          aria-label="Your plan"
          className="motion-rise absolute right-0 z-40 mt-2 max-h-[calc(100dvh-5rem)] w-[22rem] overflow-y-auto rounded-xl border border-line bg-white shadow-xl shadow-brand-900/10"
          style={{ ["--rise-delay" as string]: "0ms" }}
        >
          <div className="border-b border-line bg-surface/60 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Your {PRODUCT_NAME} plan</p>
            <p className="mt-0.5 font-extrabold text-ink">{planLabel(plan)}</p>
          </div>

          {metered && (
            <div className="px-4 pt-3.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                <span
                  className={`block h-full rounded-full ${full ? "bg-loss" : "bg-brand-600"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted">
                <strong className="text-ink">{usage.used.toLocaleString("en-GB")}</strong> of{" "}
                {formatQuestions(plan.questions)} Scout questions this month
              </p>
            </div>
          )}
          {!metered && (
            <p className="px-4 pt-3.5 text-xs text-muted">
              {plan.questions === null ? "Unlimited Scout questions." : "Scout questions aren’t metered."}
            </p>
          )}

          {locked.length > 0 ? (
            <div className="p-2 pt-3">
              <p className="px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Not in your plan</p>
              <ul className="mt-1">
                {locked.map((feature) => (
                  <li key={feature}>
                    <button
                      type="button"
                      onClick={act(() => open({ kind: "feature", feature }))}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-ink transition-colors hover:bg-brand-50"
                    >
                      <LockIcon className="size-3.5 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1 truncate">{FEATURES[feature].name}</span>
                      <span className="shrink-0 text-[11px] font-semibold text-brand-700">
                        {PLANS[FEATURES[feature].plan].name}+
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="px-4 pt-3 text-sm text-muted">Every {PRODUCT_NAME} feature is in your plan.</p>
          )}
          <div className="border-t border-line p-2">
            <button
              type="button"
              onClick={act(() => open())}
              className="w-full rounded-lg px-2 py-2 text-left text-sm font-bold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-900"
            >
              {plan.id === "enterprise" ? "Plans & billing →" : "Compare plans →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
