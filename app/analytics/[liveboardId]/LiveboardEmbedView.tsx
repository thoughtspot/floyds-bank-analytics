"use client";

import { useCallback, useEffect, useState } from "react";
import { Action, SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import { LiveboardEmbed } from "@thoughtspot/visual-embed-sdk/react";
import EmbedStatus from "../../components/thoughtspot/EmbedStatus";
import { LIVEBOARD_PRERENDER } from "../../components/thoughtspot/LiveboardPrewarm";
import { logEmbedError, summarizeEmbedError } from "../../components/thoughtspot/embedErrors";
import { initThoughtSpot } from "../../components/thoughtspot/sdk";

// Module constants, so the embed's props are stable and the iframe isn't rebuilt.
// Explore is hidden: visualizations offer Spotter 3 analysis instead.
const HIDDEN_ACTIONS = [Action.Explore];
const EMBED_STYLE = { height: "100%", width: "100%" } as const;
const SPOTTER_VERSION = SpotterExperienceVersion.SPOTTER_2026_11;

const UNAVAILABLE =
  "The analytics service isn’t available right now. Check the connection settings and try again.";

type InitState = { status: "loading" } | { status: "ready" } | { status: "error"; message: string };

/** Renders the one embedded Liveboard, once the SDK has finished initializing. */
export default function LiveboardEmbedView({
  liveboardId,
  username,
}: {
  liveboardId: string;
  username: string;
}) {
  const [init, setInit] = useState<InitState>({ status: "loading" });
  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    initThoughtSpot(username).then(
      () => {
        if (!cancelled) setInit({ status: "ready" });
      },
      (error: unknown) => {
        console.warn("[liveboard] init failed:", error instanceof Error ? error.message : error);
        if (!cancelled) setInit({ status: "error", message: UNAVAILABLE });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [username]);

  const handleError = useCallback((payload: unknown) => {
    const summary = summarizeEmbedError(payload);
    logEmbedError("liveboard", summary);
    if (summary.fatal) {
      setFatal(`${UNAVAILABLE} (${summary.code})`);
    }
  }, []);

  if (init.status === "loading") return <EmbedStatus state="loading" />;
  if (init.status === "error") return <EmbedStatus state="error" message={init.message} />;

  return (
    <div className="relative h-full min-h-0 w-full">
      <LiveboardEmbed
        liveboardId={liveboardId}
        preRenderConfig={LIVEBOARD_PRERENDER}
        hiddenActions={HIDDEN_ACTIONS}
        updatedSpotterChatPrompt
        spotterExperienceVersion={SPOTTER_VERSION}
        enableLiveboardDataCache
        enable2ColumnLayout
        style={EMBED_STYLE}
        onError={handleError}
      />
      {fatal && (
        <div role="alert" className="absolute inset-x-0 top-0 z-10 flex justify-center p-3">
          <p className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-ink shadow-sm">
            {fatal}
          </p>
        </div>
      )}
    </div>
  );
}
