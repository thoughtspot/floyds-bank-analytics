"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CloseIcon, CollapseIcon, ExpandIcon, LockIcon, NewChatIcon, SendIcon, SparkleIcon } from "../icons";
import { limitReached, PLANS, useUsage } from "../plans/plans";
import UsageMeter from "../plans/UsageMeter";
import { useScout, type ScoutStatus } from "./ScoutProvider";
import Markdown from "./Markdown";
import type { ScoutMessage } from "./askScout";

// The embed SDK only runs in the browser, and only loads once a chart arrives.
const ScoutAnswerChart = dynamic(() => import("./ScoutAnswerChart"), {
  ssr: false,
});

const STARTERS = [
  "Credit card balances by age group and gender",
  "Which age groups hold the most savings?",
  "Platinum card balances by credit rating and age group",
] as const;

/** Space above a new question once it is scrolled to the top, in pixels. */
const QUESTION_TOP_GAP = 16;

/** The message list's bottom padding (py-5), in pixels. */
const LIST_BOTTOM_PADDING = 20;

/** Elements marked with this attribute open or toggle the chat themselves. */
const TRIGGER_SELECTOR = "[data-scout-trigger]";

/**
 * Scout's chat, as a drawer on the right of the screen. It stays mounted when
 * closed, so its charts don't reload, and can widen for charts.
 */
export default function ScoutChat() {
  const { isOpen, isThinking, status, messages, closeChat, ask, openPlans, newChat } = useScout();
  const usage = useUsage();
  const atLimit = limitReached(usage);
  const [draft, setDraft] = useState("");
  const [wide, setWide] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeChat();
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Element | null;
      if (!target || panelRef.current?.contains(target)) return;
      if (target.closest(TRIGGER_SELECTOR)) return;
      closeChat();
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen, closeChat]);

  const latestQuestionIndex = messages.findLastIndex((message) => message.role === "user");
  const latestQuestionId = messages[latestQuestionIndex]?.id;
  const earlierMessages =
    latestQuestionIndex < 0 ? messages : messages.slice(0, latestQuestionIndex);
  const latestTurn = latestQuestionIndex < 0 ? [] : messages.slice(latestQuestionIndex);

  // The latest question and its answer take at least the chat's height, so
  // the question can reach the top even before the answer has arrived.
  const [viewHeight, setViewHeight] = useState(0);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => setViewHeight(scroller.clientHeight));
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);
  const turnMinHeight = Math.max(0, viewHeight - QUESTION_TOP_GAP - LIST_BOTTOM_PADDING);

  // When a question is sent, bring it to the top of the chat once. The answer
  // then streams in below it without moving the view, so it reads from its
  // first line, however long it gets or however many charts it has.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!latestQuestionId || !scroller) return;
    const question = scroller.querySelector(`[data-question-id="${latestQuestionId}"]`);
    if (!question) return;
    const top =
      scroller.scrollTop +
      question.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      QUESTION_TOP_GAP;
    scroller.scrollTo({ top, behavior: "smooth" });
  }, [latestQuestionId]);

  function renderMessage({ id, role, content, charts, error, notice }: ScoutMessage) {
    if (notice) {
      return (
        <div
          key={id}
          role="status"
          className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice === "limit"
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-brand-200 bg-brand-50 text-brand-950"
          }`}
        >
          <span
            className={`mt-0.5 h-fit rounded-md p-1 ${
              notice === "limit" ? "bg-amber-200 text-amber-900" : "bg-brand-500 text-brand-950"
            }`}
          >
            {notice === "limit" ? <LockIcon className="size-3.5" /> : <SparkleIcon className="size-3.5" />}
          </span>
          <div className="min-w-0">
            <p>{content}</p>
            {notice === "limit" && (
              <button
                type="button"
                onClick={openPlans}
                className="mt-1.5 text-sm font-bold text-brand-800 underline-offset-4 hover:underline"
              >
                See upgrade options →
              </button>
            )}
          </div>
        </div>
      );
    }
    if (role === "user") {
      return (
        <div key={id} data-question-id={id} className="flex justify-end">
          <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-700 px-3.5 py-2 text-sm whitespace-pre-wrap text-white">
            {content}
          </p>
        </div>
      );
    }
    if (!content && !charts?.length) return null;
    return (
      <div key={id} className="space-y-3">
        {content && (
          <div
            className={`w-fit max-w-full min-w-0 rounded-2xl rounded-bl-sm border px-4 py-3 text-sm ${
              error ? "border-red-200 bg-red-50 text-red-900" : "border-line bg-white text-ink"
            }`}
          >
            <Markdown>{content}</Markdown>
          </div>
        )}
        {charts?.map((chart) => (
          <ScoutAnswerChart key={chart.messageId} chart={chart} />
        ))}
      </div>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft;
    if (atLimit) {
      openPlans();
      return;
    }
    setDraft("");
    // Out of questions: keep it in the box for after an upgrade.
    void ask(question).then((sent) => {
      if (!sent) setDraft(question);
    });
  }

  const iconButton =
    "relative rounded-md p-1.5 text-brand-200 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40";

  return (
    <aside
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="scout-chat-title"
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-white shadow-2xl shadow-brand-950/20 transition-[translate,width,visibility] duration-300 ease-out ${
        wide ? "sm:w-[min(960px,72vw)]" : "sm:w-[520px]"
      } ${isOpen ? "visible translate-x-0" : "invisible translate-x-full"}`}
    >
      <div className="relative flex shrink-0 items-center gap-3 overflow-hidden bg-brand-900 px-4 py-3.5 text-white sm:px-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-10 size-40 rounded-full bg-brand-500/30 blur-2xl"
        />
        <span className="relative rounded-lg bg-brand-500 p-1.5 text-brand-950">
          <SparkleIcon className="size-5" />
        </span>
        <div className="relative min-w-0 flex-1">
          <h2 id="scout-chat-title" className="text-sm font-bold">
            Scout
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-brand-200">
            <span className="size-1.5 rounded-full bg-brand-400" />
            Your banking data assistant
          </p>
        </div>
        <button
          type="button"
          onClick={newChat}
          disabled={isThinking || messages.length === 0}
          aria-label="Start a new chat"
          title="New chat"
          className={iconButton}
        >
          <NewChatIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => setWide((value) => !value)}
          aria-label={wide ? "Make the chat narrower" : "Make the chat wider"}
          aria-pressed={wide}
          title={wide ? "Narrower" : "Wider"}
          className={`${iconButton} hidden sm:block`}
        >
          {wide ? <CollapseIcon className="size-5" /> : <ExpandIcon className="size-5" />}
        </button>
        <button
          type="button"
          onClick={closeChat}
          aria-label="Close Scout chat"
          title="Close"
          className={iconButton}
        >
          <CloseIcon className="size-5" />
        </button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-surface">
        <div className="mx-auto max-w-3xl space-y-4 px-4 py-5 sm:px-5">
          {messages.length === 0 && (
            <div className="py-6">
              <p className="text-base font-bold text-ink">Hello, I&rsquo;m Scout.</p>
              <p className="mt-1 text-sm text-muted">
                Ask me about deposits, cards, lending, customers, and more. I&rsquo;ll answer with
                the figures and a chart. Here are a few ideas:
              </p>
              <ul className="mt-5 space-y-2">
                {STARTERS.map((starter) => (
                  <li key={starter}>
                    <button
                      type="button"
                      onClick={() => void ask(starter)}
                      className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left text-sm font-medium text-ink transition-colors hover:border-brand-300 hover:bg-brand-50"
                    >
                      <SparkleIcon className="size-4 shrink-0 text-brand-600" />
                      {starter}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {earlierMessages.map(renderMessage)}
          {latestTurn.length > 0 && (
            <div className="space-y-4" style={{ minHeight: turnMinHeight }}>
              {latestTurn.map(renderMessage)}
              {status && <StatusLine status={status} />}
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="shrink-0 border-t border-line bg-white p-3 sm:p-4">
        <UsageMeter onPlans={openPlans} className="mx-auto mb-3 max-w-3xl" />
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <label htmlFor="scout-chat-input" className="sr-only">
            Ask Scout a question
          </label>
          <input
            ref={inputRef}
            id="scout-chat-input"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={
              atLimit
                ? `You’ve used all your Scout questions on ${PLANS[usage.plan].name}`
                : "Ask a question…"
            }
            autoComplete="off"
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm outline-none placeholder:text-muted focus:border-brand-600 focus:bg-white"
          />
          {atLimit ? (
            <button
              type="submit"
              className="rounded-lg bg-brand-700 px-3.5 py-2.5 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-brand-800"
            >
              Upgrade →
            </button>
          ) : (
            <button
              type="submit"
              disabled={!draft.trim() || isThinking}
              aria-label="Send question"
              className="rounded-lg bg-brand-700 p-3 text-white transition-colors hover:bg-brand-800 disabled:opacity-40"
            >
              <SendIcon className="size-4" />
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}

/** What Scout is doing now, with the time since the question was sent. */
function StatusLine({ status }: { status: ScoutStatus }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = now === null ? 0 : Math.max(0, (now - status.startedAt) / 1000);

  return (
    <p className="flex items-center gap-2 text-xs text-muted" role="status" aria-live="polite">
      <span className="flex gap-1" aria-hidden="true">
        <span className="size-1.5 animate-pulse rounded-full bg-brand-600" />
        <span className="size-1.5 animate-pulse rounded-full bg-brand-600 [animation-delay:150ms]" />
        <span className="size-1.5 animate-pulse rounded-full bg-brand-600 [animation-delay:300ms]" />
      </span>
      <span className="min-w-0 truncate">{status.label}…</span>
      <span className="ml-auto shrink-0 tabular-nums">{seconds.toFixed(0)}s</span>
    </p>
  );
}
