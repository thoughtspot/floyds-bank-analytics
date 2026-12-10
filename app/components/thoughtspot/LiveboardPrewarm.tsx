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
 * One hidden Liveboard frame, shared by every embedded Liveboard. It loads the
 * analytics app and signs in while the user is still on another page, so
 * opening a Liveboard only navigates that warm frame. Each LiveboardEmbed with
 * the same preRenderConfig shows it on mount and hides it (instead of
 * destroying it) on unmount, so going back and opening another one stays fast.
 *
 * The frame is only reused when its action settings match the embed's, and
 * those follow the pricing plan, so each plan has its own frame: the id names
 * the plan (see actionPolicy.ts).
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

export default function LiveboardPrewarm({ username }: { username: string }) {
  const [ready, setReady] = useState(false);
  const policy = useActionPolicy();
  const frameRef = useEmbedRef<typeof LiveboardEmbed>();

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
