"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  consumeQuestion,
  formatQuestions,
  limitReached,
  PLANS,
  planLabel,
  usageStore,
} from "../plans/plans";
import type { UpgradeOutcome } from "../plans/UpgradeDialog";
import { useUpgrade } from "../plans/UpgradeProvider";
import ScoutChat from "./ScoutChat";
import { askScout, type ScoutMessage } from "./askScout";
import type { ScoutChart, TranscriptMessage } from "./protocol";

export type ScoutStatus = {
  label: string;
  /** performance.now() when the current question was sent. */
  startedAt: number;
};

type ScoutContextValue = {
  isOpen: boolean;
  isThinking: boolean;
  status: ScoutStatus | null;
  messages: readonly ScoutMessage[];
  openChat: () => void;
  closeChat: () => void;
  /**
   * Sends a question. Resolves false, sending nothing, when the plan's
   * question allowance is used up (the upgrade flow opens instead).
   */
  ask: (question: string) => Promise<boolean>;
  /** Opens the plans, telling the chat how an upgrade or booking went. */
  openPlans: () => void;
  /** Clears the conversation, unless Scout is still answering. */
  newChat: () => void;
};

const ScoutContext = createContext<ScoutContextValue | null>(null);

export function useScout() {
  const context = useContext(ScoutContext);
  if (!context) {
    throw new Error("useScout must be used within a ScoutProvider");
  }
  return context;
}

export default function ScoutProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<ScoutStatus | null>(null);
  const [messages, setMessages] = useState<ScoutMessage[]>([]);
  // The full transcript, including tool calls and results, which the server
  // needs to continue multi-step tools. Only the text is shown.
  const transcriptRef = useRef<TranscriptMessage[]>([]);
  const busyRef = useRef(false);

  const openChat = useCallback(() => setIsOpen(true), []);
  const closeChat = useCallback(() => setIsOpen(false), []);
  const { open: openUpgrade } = useUpgrade();

  const addNotice = useCallback((notice: "limit" | "done", content: string) => {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content, notice }]);
  }, []);

  /** After an upgrade or a booking from the chat, Scout says what changed. */
  const onUpgradeDone = useCallback(
    (outcome: UpgradeOutcome) =>
      addNotice(
        "done",
        outcome.kind === "upgrade"
          ? `You’re on the ${planLabel(outcome.plan)} now, with ${
              outcome.available === null
                ? "unlimited questions"
                : `${outcome.available.toLocaleString("en-GB")} questions`
            } available. Ask away.`
          : `Plan review booked with ${outcome.rep} on ${outcome.when.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })} at ${outcome.when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. The invitation is in your inbox.`,
      ),
    [addNotice],
  );

  const openPlans = useCallback(
    () => openUpgrade({ kind: limitReached(usageStore.get()) ? "limit" : "browse" }, onUpgradeDone),
    [openUpgrade, onUpgradeDone],
  );

  const ask = useCallback(async (question: string) => {
    const content = question.trim();
    if (!content || busyRef.current) return false;

    // Each question uses one from the plan's monthly allowance. Out of
    // questions: nothing is sent, and the upgrade flow opens.
    if (!consumeQuestion()) {
      setIsOpen(true);
      openUpgrade({ kind: "limit" }, onUpgradeDone);
      return false;
    }
    const lastQuestion = limitReached(usageStore.get());
    busyRef.current = true;

    const replyId = crypto.randomUUID();
    const startedAt = performance.now();
    setIsOpen(true);
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", content },
      { id: replyId, role: "assistant", content: "" },
    ]);
    setStatus({ label: "Sending", startedAt });

    const updateReply = (update: (message: ScoutMessage) => ScoutMessage) =>
      setMessages((prev) =>
        prev.map((message) => (message.id === replyId ? update(message) : message)),
      );
    // Charts arrive while the analysis runs, before the reply's text. Hold
    // them until the reply has finished, so the text reads first and the
    // charts follow under it.
    const heldCharts: ScoutChart[] = [];

    try {
      await askScout(content, transcriptRef.current, (event) => {
        switch (event.type) {
          case "status":
            setStatus({ label: event.label, startedAt });
            break;
          case "text":
            updateReply((message) => ({
              ...message,
              content: message.content + event.delta,
            }));
            break;
          case "discard":
            updateReply((message) => ({ ...message, content: "" }));
            break;
          case "chart":
            heldCharts.push(event.chart);
            break;
          case "done":
            transcriptRef.current = event.transcript;
            break;
          case "error":
            updateReply((message) => ({
              ...message,
              error: true,
              content: message.content ? `${message.content}\n\n${event.message}` : event.message,
            }));
            break;
        }
      });
    } catch {
      updateReply((message) => ({
        ...message,
        error: true,
        content: "Scout couldn't be reached. Check that the dev server is running.",
      }));
    } finally {
      if (heldCharts.length > 0) {
        updateReply((message) => ({ ...message, charts: [...heldCharts] }));
      }
      busyRef.current = false;
      setStatus(null);
      if (lastQuestion) {
        const plan = PLANS[usageStore.get().plan];
        addNotice(
          "limit",
          `That was the last of your ${formatQuestions(plan.questions)} Scout questions on the ${planLabel(plan)} this month. Upgrade to keep asking, or talk to your relationship manager.`,
        );
      }
    }
    return true;
  }, [openUpgrade, onUpgradeDone, addNotice]);

  const newChat = useCallback(() => {
    if (busyRef.current) return;
    transcriptRef.current = [];
    setMessages([]);
  }, []);

  const value = useMemo(
    () => ({
      isOpen,
      isThinking: status !== null,
      status,
      messages,
      openChat,
      closeChat,
      ask,
      openPlans,
      newChat,
    }),
    [isOpen, status, messages, openChat, closeChat, ask, openPlans, newChat],
  );

  return (
    <ScoutContext value={value}>
      {children}
      <ScoutChat />
    </ScoutContext>
  );
}
