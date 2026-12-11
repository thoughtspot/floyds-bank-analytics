"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HostEvent, SpotterExperienceVersion } from "@thoughtspot/visual-embed-sdk";
import { SpotterEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";
import { LockIcon } from "../components/icons";
import {
  consumeQuestion,
  firstName,
  formatQuestions,
  limitReached,
  PLANS,
  planLabel,
  useAccount,
  usageStore,
  useUsage,
} from "../components/plans/plans";
import UsageMeter from "../components/plans/UsageMeter";
import { useUpgrade } from "../components/plans/UpgradeProvider";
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
  const usage = useUsage();
  const atLimit = limitReached(usage);
  const { open: openUpgrade } = useUpgrade();
  const openPlans = useCallback(
    () => openUpgrade({ kind: atLimit ? "limit" : "browse" }),
    [openUpgrade, atLimit],
  );

  // Every question asked in the chat uses one from the plan's allowance. At the
  // limit the chat is covered (below), so no more can be asked; while an answer
  // is still coming, it waits, so the last answer can be read in full.
  const [answering, setAnswering] = useState(false);
  const answeringTimer = useRef<number | undefined>(undefined);
  const handleQueryTriggered = useCallback(() => {
    consumeQuestion();
    setAnswering(true);
    // In case the end of the answer is never reported.
    window.clearTimeout(answeringTimer.current);
    answeringTimer.current = window.setTimeout(() => setAnswering(false), 90_000);
  }, []);
  const handleResponseComplete = useCallback(() => {
    window.clearTimeout(answeringTimer.current);
    setAnswering(false);
  }, []);
  useEffect(() => () => window.clearTimeout(answeringTimer.current), []);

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
      if (limitReached(usageStore.get())) {
        openUpgrade({ kind: "limit" });
        return;
      }
      void embedRef.current?.trigger(HostEvent.SpotterSearch, { query: question, executeSearch: true });
    },
    [embedRef, openUpgrade],
  );

  if (init.status === "loading") return <EmbedStatus state="loading" label={LOADING_LABEL} />;
  if (init.status === "error") {
    return <EmbedStatus state="error" title="Scout couldn’t be loaded." message={UNAVAILABLE} />;
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex shrink-0 items-center gap-4 border-b border-line bg-surface/60 px-3">
        <div
          role="group"
          aria-label="Starter questions"
          className="flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto py-2 text-xs"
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
        {/* The plan's question allowance, beside the starters from laptop widths up. */}
        <UsageMeter
          compact
          onPlans={openPlans}
          className="hidden w-72 shrink-0 border-l border-line py-1.5 pl-4 lg:flex xl:w-80"
        />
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
          onSpotterQueryTriggered={handleQueryTriggered}
          onSpotterResponseComplete={handleResponseComplete}
        />
        {atLimit && !answering && <LimitBar onPlans={openPlans} />}
      </div>
    </div>
  );
}

/**
 * Covers the chat once the plan's questions are used up: the question box
 * moves (mid-page on a new chat, at the foot once answers arrive), so the
 * whole chat sits under a light scrim, still readable, with the way to more
 * questions at its foot.
 */
function LimitBar({ onPlans }: { onPlans: () => void }) {
  const usage = useUsage();
  const account = useAccount();
  const plan = PLANS[usage.plan];
  return (
    <div className="absolute inset-0 flex flex-col justify-end bg-white/40">
      <div className="border-t border-line bg-white px-4 py-4 shadow-[0_-12px_30px_rgba(2,71,49,0.08)] sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-4">
          <span className="rounded-lg bg-amber-100 p-2 text-amber-900">
            <LockIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">
              You’ve used all {formatQuestions(plan.questions)} Scout questions on your{" "}
              {planLabel(plan)} this month.
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Upgrade to keep asking, or talk to {firstName(account.repName)}, your relationship
              manager. Your conversations are kept for when you’re back.
            </p>
          </div>
          <button
            type="button"
            onClick={onPlans}
            className="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-800"
          >
            See plans →
          </button>
        </div>
      </div>
    </div>
  );
}
