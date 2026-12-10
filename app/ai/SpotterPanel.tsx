"use client";

import { useCallback, useEffect, useState } from "react";
import { HostEvent, SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import { SpotterEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";
import EmbedStatus from "../components/thoughtspot/EmbedStatus";
import { logEmbedError, summarizeEmbedError } from "../components/thoughtspot/embedErrors";
import { thoughtSpotReady } from "../components/thoughtspot/sdk";
import { SPOTTER_CHAT_CONFIG } from "../components/thoughtspot/theme";

// Module constants, so the embed's props are stable and the iframe isn't rebuilt.
const EMBED_STYLE = { height: "100%", width: "100%" } as const;
const SPOTTER_VERSION = SpotterExperienceVersion.SPOTTER_2026_11;
const SIDEBAR_CONFIG = {
  enablePastConversationsSidebar: true,
  spotterSidebarDefaultExpanded: false,
  spotterSidebarTitle: "Chat history",
  spotterNewChatButtonTitle: "New conversation",
};

const UNAVAILABLE =
  "The analytics service isn’t available right now. Check the connection settings and try again.";
const LOADING_LABEL = "Loading Scout…";

const STARTERS = [
  { label: "Savings by state", question: "Savings balance by state" },
  { label: "Top mortgage counties", question: "Top 10 counties by mortgage balance" },
  { label: "Current accounts by income", question: "Average current account balance by income group" },
  { label: "Card balances by credit rating", question: "Card balances by credit rating" },
  {
    label: "Platinum cards by rating and age",
    question: "Platinum card balances by credit rating and age group",
  },
  { label: "Cards by age and gender", question: "Credit card balances by age group and gender" },
] as const;

type InitState = { status: "loading" } | { status: "ready" } | { status: "error" };

/** Waits for the shared SDK init, retrying briefly in case the app hasn't started it yet. */
async function waitForSdk(): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await thoughtSpotReady();
    } catch (error) {
      if (attempt >= 20) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

/** The starter-prompt chips and the embedded Scout chat for one data model. */
export default function SpotterPanel({ modelId }: { modelId: string }) {
  const [init, setInit] = useState<InitState>({ status: "loading" });
  const embedRef = useEmbedRef<typeof SpotterEmbed>();

  useEffect(() => {
    let cancelled = false;
    waitForSdk().then(
      () => {
        if (!cancelled) setInit({ status: "ready" });
      },
      (error: unknown) => {
        console.warn("[spotter] init failed:", error instanceof Error ? error.message : error);
        if (!cancelled) setInit({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Only logs: the embed is never destroyed because of an error.
  const handleError = useCallback((payload: unknown) => {
    logEmbedError("spotter", summarizeEmbedError(payload));
  }, []);

  const ask = useCallback(
    (question: string) => {
      void embedRef.current?.trigger(HostEvent.SpotterSearch, { query: question, executeSearch: true });
    },
    [embedRef],
  );

  if (init.status === "loading") return <EmbedStatus state="loading" label={LOADING_LABEL} />;
  if (init.status === "error") {
    return <EmbedStatus state="error" title="Scout couldn’t be loaded." message={UNAVAILABLE} />;
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div
        role="group"
        aria-label="Starter questions"
        className="flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto border-b border-line bg-surface/60 px-3 py-2 text-xs"
      >
        <span className="shrink-0 font-semibold text-muted">Try:</span>
        {STARTERS.map(({ label, question }) => (
          <button
            key={label}
            type="button"
            onClick={() => ask(question)}
            className="shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-3 py-1 font-medium text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-900"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 w-full flex-1">
        <SpotterEmbed
          ref={embedRef}
          worksheetId={modelId}
          disableSourceSelection
          hideSampleQuestions
          updatedSpotterChatPrompt
          spotterExperienceVersion={SPOTTER_VERSION}
          spotterSidebarConfig={SIDEBAR_CONFIG}
          spotterChatConfig={SPOTTER_CHAT_CONFIG}
          style={EMBED_STYLE}
          onError={handleError}
        />
      </div>
    </div>
  );
}
