"use client";

import { useEffect, useState } from "react";
import { SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import { PreRenderedLiveboardEmbed } from "@thoughtspot/visual-embed-sdk/react";
import { initThoughtSpot } from "./sdk";

/**
 * The shared pre-render id. Both this component and every LiveboardEmbed pass
 * it as preRenderConfig, which is what links them.
 */
export const LIVEBOARD_PRERENDER = { id: "bankalytics-liveboard" } as const;

/**
 * Keeps Liveboards warm. As soon as the portal opens, this loads and signs in
 * one hidden Liveboard frame (no liveboardId yet). A LiveboardEmbed that has
 * the same preRenderConfig takes that warm frame over when it mounts and
 * navigates it to its own Liveboard, so there is no cold start. When it
 * unmounts, it hides the frame instead of destroying it, and the next
 * Liveboard opens in the same frame.
 *
 * Renders nothing until init has resolved, or if it fails (the embed on the
 * Liveboard page shows that error itself).
 */
export default function LiveboardPrewarm({ username }: { username: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    initThoughtSpot(username)
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        // ThoughtSpotInit already logs init failures.
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!ready) return null;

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
