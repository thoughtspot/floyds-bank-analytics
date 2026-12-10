"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { CloseIcon, LockIcon } from "../icons";
import UpgradeDialog, { type UpgradeOutcome, type UpgradeReason } from "./UpgradeDialog";
import {
  FEATURE_ORDER,
  FEATURES,
  gatingStore,
  planHasFeature,
  planLabel,
  useFeatureAccess,
  usageStore,
  type FeatureId,
  type PlanId,
} from "./plans";

/*
 * The upgrade flow, mounted once around the portal so any page can open it: on
 * a locked feature, on Scout's question limit, or to browse plans.
 */

type UpgradeApi = {
  /** Whether the current plan includes the feature. */
  has: (feature: FeatureId) => boolean;
  /** Opens the upgrade flow. `onDone` hears about a booking or a purchase. */
  open: (reason?: UpgradeReason, onDone?: (outcome: UpgradeOutcome) => void) => void;
  /** Runs `run` when the plan includes the feature; otherwise opens the upgrade flow on it. */
  require: (feature: FeatureId, run: () => void) => void;
};

const UpgradeContext = createContext<UpgradeApi | null>(null);

export function useUpgrade() {
  const context = useContext(UpgradeContext);
  if (!context) throw new Error("useUpgrade must be used within an UpgradeProvider");
  return context;
}

export default function UpgradeProvider({ children }: { children: ReactNode }) {
  const has = useFeatureAccess();
  const [reason, setReason] = useState<UpgradeReason | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** The plan when the dialog opened, the one bought in it (if any), and who to tell. */
  const session = useRef<{ from: PlanId; to?: PlanId; onDone?: (outcome: UpgradeOutcome) => void }>({
    from: "essentials",
  });

  const open = useCallback<UpgradeApi["open"]>((next = { kind: "browse" }, onDone) => {
    session.current = { from: usageStore.get().plan, onDone };
    setReason(next);
  }, []);

  // Reads the live plan rather than closing over it, so handlers memoized
  // before an upgrade still see the new plan.
  const require = useCallback<UpgradeApi["require"]>(
    (feature, run) =>
      planHasFeature(usageStore.get().plan, feature, gatingStore.get().enabled) ? run() : open({ kind: "feature", feature }),
    [open],
  );

  const api = useMemo(() => ({ has, open, require }), [has, open, require]);

  const onDone = useCallback((outcome: UpgradeOutcome) => {
    if (outcome.kind === "upgrade") session.current.to = outcome.plan.id;
    session.current.onDone?.(outcome);
  }, []);

  const onClose = useCallback(() => {
    setReason(null);
    const { from, to } = session.current;
    if (!to) return;
    const unlocked = FEATURE_ORDER.filter(
      (feature) => !planHasFeature(from, feature) && planHasFeature(to, feature),
    ).map((feature) => FEATURES[feature].name);
    setToast(
      `You’re on the ${planLabel(to)} now.${unlocked.length ? ` Unlocked: ${unlocked.join(", ")}.` : ""}`,
    );
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <UpgradeContext value={api}>
      {children}
      {reason && <UpgradeDialog reason={reason} onClose={onClose} onDone={onDone} />}
      {toast && (
        <div
          role="status"
          className="motion-rise fixed bottom-6 left-1/2 z-[80] flex w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 items-start gap-3 rounded-xl bg-brand-900 px-4 py-3 text-sm text-white shadow-2xl shadow-brand-950/30"
          style={{ ["--rise-delay" as string]: "0ms" }}
        >
          <span className="mt-0.5 rounded-md bg-brand-500 p-1 text-brand-950">
            <UnlockedIcon className="size-3.5" />
          </span>
          <span className="min-w-0 flex-1">{toast}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setToast(null)}
            className="rounded p-0.5 text-brand-200 hover:text-white"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      )}
    </UpgradeContext>
  );
}

function UnlockedIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 7.8-1.2" />
    </svg>
  );
}

/**
 * A portal button for an analytics action. When the plan doesn't include its
 * feature it shows a lock and a tip, and opens the upgrade flow; otherwise it
 * runs `onUnlocked`. (The embed's own greyed-out actions can't be clicked.)
 */
export function GatedButton({
  feature,
  onUnlocked,
  disabled,
  className = "",
  lockedClassName,
  children,
  ...rest
}: {
  feature: FeatureId;
  onUnlocked: () => void;
  /** Replaces className while the feature is locked. */
  lockedClassName?: string;
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onClick"
>) {
  const { has, open } = useUpgrade();
  const locked = !has(feature);
  const info = FEATURES[feature];
  return (
    <span className="group/gate relative inline-flex">
      <button
        type="button"
        {...rest}
        // A locked button stays clickable: it's the way to the upgrade flow.
        disabled={!locked && disabled}
        aria-describedby={locked ? `gate-tip-${feature}` : undefined}
        onClick={() => (locked ? open({ kind: "feature", feature }) : onUnlocked())}
        className={locked ? (lockedClassName ?? `${className} text-muted`) : className}
      >
        {locked && <LockIcon className="size-3.5" />}
        {children}
      </button>
      {locked && (
        <span
          id={`gate-tip-${feature}`}
          role="tooltip"
          className="pointer-events-none absolute top-full right-0 z-40 mt-2 w-60 rounded-lg bg-brand-950 px-3 py-2 text-left text-xs leading-snug text-brand-100 opacity-0 shadow-xl transition-opacity duration-150 group-focus-within/gate:opacity-100 group-hover/gate:opacity-100"
        >
          <strong className="block text-white">{info.name}</strong>
          Included in the {planLabel(info.plan)}. Click to see plans.
        </span>
      )}
    </span>
  );
}
