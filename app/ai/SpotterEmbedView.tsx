"use client";

import {
  HostEvent,
  SpotterExperienceVersion,
  type SpotterChatViewConfig,
  type SpotterSidebarViewConfig,
} from "@thoughtspot/visual-embed-sdk";
import { SpotterEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LockIcon, SparkleIcon } from "../components/icons";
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
import { initThoughtSpot } from "../components/thoughtspot/sdk";

// Module constants keep the embed's props stable, so the iframe is never rebuilt.

const SIDEBAR_CONFIG: SpotterSidebarViewConfig = {
  enablePastConversationsSidebar: true,
  spotterSidebarDefaultExpanded: false,
  spotterSidebarTitle: "Chat history",
  spotterNewChatButtonTitle: "New conversation",
};

const EMBED_STYLE: CSSProperties = { height: "100%", width: "100%" };

/** Answer cards are labelled with the portal's assistant name. */
const SPOTTER_CHAT: SpotterChatViewConfig = { toolResponseCardBrandingLabel: "Scout" };

/** Written against the Banking model's real columns. */
const STARTER_PROMPTS = [
  {
    label: "Savings by state",
    query: "Savings balance by state",
  },
  {
    label: "Top mortgage counties",
    query: "Top 10 counties by mortgage balance",
  },
  {
    label: "Current accounts by income",
    query: "Average current account balance by income group",
  },
  {
    label: "Card balances by credit rating",
    query: "Card balances by credit rating",
  },
  {
    label: "Platinum cards by rating and age",
    query: "Platinum card balances by credit rating and age group",
  },
  {
    label: "Cards by age and gender",
    query: "Credit card balances by age group and gender",
  },
] as const;

type InitState = { status: "loading" } | { status: "ready" } | { status: "error"; message: string };

export default function SpotterEmbedView({
  worksheetId,
  username,
}: {
  worksheetId: string;
  username: string;
}) {
  const [init, setInit] = useState<InitState>({ status: "loading" });
  const [fatalError, setFatalError] = useState<string | null>(null);
  const embedRef = useEmbedRef<typeof SpotterEmbed>();
  const usage = useUsage();
  const atLimit = limitReached(usage);
  const { open: openUpgrade } = useUpgrade();
  const openPlans = useCallback(
    () => openUpgrade({ kind: atLimit ? "limit" : "browse" }),
    [openUpgrade, atLimit],
  );

  useEffect(() => {
    let active = true;
    initThoughtSpot(username).then(
      () => {
        if (active) setInit({ status: "ready" });
      },
      (error: unknown) => {
        if (active) {
          setInit({
            status: "error",
            message: error instanceof Error ? error.message : "The analytics service failed to start.",
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [username]);

  // Log every embed error readably; show only fatal ones, without destroying the embed.
  const handleError = useCallback((payload: unknown) => {
    const summary = summarizeEmbedError(payload);
    logEmbedError("assistant", summary);
    if (summary.fatal) {
      setFatalError(summary.message || "We couldn't sign you in or start the assistant.");
    }
  }, []);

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

  const askStarter = useCallback(
    (query: string) => {
      if (limitReached(usageStore.get())) {
        openUpgrade({ kind: "limit" });
        return;
      }
      embedRef.current
        ?.trigger(HostEvent.SpotterSearch, { query, executeSearch: true })
        .catch(() => console.warn("[assistant] starter prompt could not be sent"));
    },
    [embedRef, openUpgrade],
  );

  if (init.status === "loading") {
    return <EmbedStatus state="loading" label="Loading the assistant…" />;
  }
  if (init.status === "error") {
    return (
      <EmbedStatus state="error" title="The assistant isn’t available." message={init.message} />
    );
  }

  return (
    <>
      <div className="shrink-0 border-b border-line bg-white">
        {/* One row that scrolls sideways on narrow screens, so it never takes height from the chat. */}
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-2 text-xs [scrollbar-width:none]">
            <span className="mr-1 flex shrink-0 items-center gap-1.5 font-semibold text-muted">
              <SparkleIcon className="size-3.5 text-brand-700" />
              Try:
            </span>
            {STARTER_PROMPTS.map(({ label, query }) => (
              <button
                key={label}
                type="button"
                title={query}
                onClick={() => askStarter(query)}
                className="shrink-0 rounded-full border border-line bg-white px-3 py-1 font-medium whitespace-nowrap text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-900 active:bg-brand-100"
              >
                {label}
              </button>
            ))}
          </div>
          {/* The plan's question allowance, beside the starters on wide screens. */}
          <UsageMeter
            onPlans={openPlans}
            className="hidden w-80 shrink-0 border-l border-line py-1.5 pl-4 xl:flex"
          />
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <SpotterEmbed
          ref={embedRef}
          worksheetId={worksheetId}
          disableSourceSelection
          hideSampleQuestions
          updatedSpotterChatPrompt
          spotterExperienceVersion={SpotterExperienceVersion.SPOTTER_2026_11}
          spotterSidebarConfig={SIDEBAR_CONFIG}
          spotterChatConfig={SPOTTER_CHAT}
          className="h-full w-full"
          style={EMBED_STYLE}
          onError={handleError}
          onSpotterQueryTriggered={handleQueryTriggered}
          onSpotterResponseComplete={handleResponseComplete}
        />
        {atLimit && !answering && !fatalError && <LimitBar onPlans={openPlans} />}
        {fatalError && (
          <div className="absolute inset-0">
            <EmbedStatus
              state="error"
              title="The assistant isn’t available."
              message={fatalError}
            />
          </div>
        )}
      </div>
    </>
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
