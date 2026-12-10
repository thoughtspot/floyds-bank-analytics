"use client";

import { HostEvent } from "@thoughtspot/visual-embed-sdk";
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { GatedButton } from "../../components/plans/UpgradeProvider";

/*
 * The Liveboard page's toolbar buttons (Schedule, Share, Download PDF) sit
 * outside the embed, in the server-rendered toolbar. This context lets the
 * embed view hand them its trigger once it's ready.
 */

type Trigger = (event: HostEvent) => void;

type ControlsValue = {
  /** The embed view registers its trigger (null when it unmounts). */
  register: (trigger: Trigger | null) => void;
  trigger: Trigger;
};

const ControlsContext = createContext<ControlsValue | null>(null);

export function LiveboardControlsProvider({ children }: { children: ReactNode }) {
  const current = useRef<Trigger | null>(null);
  const register = useCallback((trigger: Trigger | null) => {
    current.current = trigger;
  }, []);
  const trigger = useCallback<Trigger>((event) => current.current?.(event), []);
  const value = useMemo(() => ({ register, trigger }), [register, trigger]);
  return <ControlsContext value={value}>{children}</ControlsContext>;
}

/** For the embed view: hands its trigger to the toolbar. Outside a provider, a no-op. */
export function useRegisterLiveboardControls() {
  return useContext(ControlsContext)?.register;
}

const BASE =
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";
const BUTTON = `${BASE} border-line bg-white text-brand-800 hover:border-brand-300 hover:bg-brand-50`;
const PRIMARY = `${BASE} border-brand-700 bg-brand-700 text-white hover:border-brand-800 hover:bg-brand-800`;
/** A locked feature: quieter, with the lock icon GatedButton adds. */
const LOCKED = `${BASE} border-line bg-white text-muted hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800`;

/**
 * Schedule, Share and Download PDF for the open Liveboard. Each is a plan
 * feature: on a plan without it, the button shows a lock and opens the
 * upgrade flow instead.
 */
export function LiveboardActions() {
  const controls = useContext(ControlsContext);
  if (!controls) return null;
  const { trigger } = controls;
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      <GatedButton
        feature="schedule"
        className={`${BUTTON} hidden sm:inline-flex`}
        lockedClassName={`${LOCKED} hidden sm:inline-flex`}
        onUnlocked={() => trigger(HostEvent.Schedule)}
      >
        Schedule
      </GatedButton>
      <GatedButton
        feature="share"
        className={`${BUTTON} hidden sm:inline-flex`}
        lockedClassName={`${LOCKED} hidden sm:inline-flex`}
        onUnlocked={() => trigger(HostEvent.Share)}
      >
        Share
      </GatedButton>
      <GatedButton
        feature="export"
        className={PRIMARY}
        lockedClassName={LOCKED}
        onUnlocked={() => trigger(HostEvent.DownloadAsPdf)}
      >
        Download PDF
      </GatedButton>
    </div>
  );
}
