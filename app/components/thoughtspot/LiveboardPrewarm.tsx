"use client";

import { useEffect, useState } from "react";
import { SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import { PreRenderedLiveboardEmbed } from "@thoughtspot/visual-embed-sdk/react";
import { initThoughtSpot } from "./sdk";

/**
 * One hidden Liveboard frame, shared by every embedded Liveboard. It loads the
 * analytics app and signs in while the user is still on another page, so
 * opening a Liveboard only navigates that warm frame. Each LiveboardEmbed with
 * the same preRenderConfig shows it on mount and hides it (instead of
 * destroying it) on unmount, so going back and opening another one stays fast.
 */
export const LIVEBOARD_PRERENDER = { id: "bankalytics-liveboard" } as const;

export default function LiveboardPrewarm({ username }: { username: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    initThoughtSpot(username).then(
      () => !cancelled && setReady(true),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!ready) return null;
  // No liveboardId: the frame is warmed without a Liveboard and each
  // LiveboardEmbed navigates it to its own.
  return (
    <PreRenderedLiveboardEmbed
      preRenderConfig={LIVEBOARD_PRERENDER}
      updatedSpotterChatPrompt
      spotterExperienceVersion={SpotterExperienceVersion.SPOTTER_2026_11}
      enableLiveboardDataCache
      enable2ColumnLayout
    />
  );
}
