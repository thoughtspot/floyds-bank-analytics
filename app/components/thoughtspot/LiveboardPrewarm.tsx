"use client";

import { useEffect, useState } from "react";
import { SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import {
  type LiveboardEmbed,
  PreRenderedLiveboardEmbed,
  useEmbedRef,
} from "@thoughtspot/visual-embed-sdk/react";
import { useActionPolicy } from "../plans/actionPolicy";
import { initThoughtSpot } from "./sdk";

/**
 * The shared pre-render config. Both this component and every LiveboardEmbed
 * pass it as preRenderConfig, which is what links them. The frame is only
 * reused when its action settings match the embed's, and those follow the
 * pricing plan, so each plan has its own frame: the id names the plan (see
 * actionPolicy.ts). One object per plan, so the prop stays stable.
 */
const PRERENDER_CONFIGS = new Map<string, { id: string }>();

export function liveboardPrerender(policyKey: string) {
  let config = PRERENDER_CONFIGS.get(policyKey);
  if (!config) {
    config = { id: `bankalytics-liveboard-${policyKey}` };
    PRERENDER_CONFIGS.set(policyKey, config);
  }
  return config;
}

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
  const policy = useActionPolicy();
  const frameRef = useEmbedRef<typeof LiveboardEmbed>();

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

  // When the plan changes, the old plan's frame is no longer used: remove it
  // rather than keep a hidden copy of the analytics app loaded (on unmount the
  // SDK only hides a warm frame).
  useEffect(() => {
    if (!ready) return;
    const frame = frameRef.current;
    return () => {
      if (!frame) return;
      const { wrapper } = frame.getPreRenderIds();
      frame.destroy();
      // destroy() can leave a warm frame's wrapper (and its iframe) behind.
      document.getElementById(wrapper)?.remove();
    };
  }, [ready, policy.key, frameRef]);

  if (!ready) return null;

  return (
    <PreRenderedLiveboardEmbed
      key={policy.key}
      ref={frameRef}
      preRenderConfig={liveboardPrerender(policy.key)}
      {...policy.props}
      updatedSpotterChatPrompt
      spotterExperienceVersion={SpotterExperienceVersion.SPOTTER_2026_11}
      enableLiveboardDataCache
      enable2ColumnLayout
    />
  );
}
