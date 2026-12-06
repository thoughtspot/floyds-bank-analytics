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
  ask: (question: string) => Promise<void>;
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

  const ask = useCallback(async (question: string) => {
    const content = question.trim();
    if (!content || busyRef.current) return;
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
    }
  }, []);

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
      newChat,
    }),
    [isOpen, status, messages, openChat, closeChat, ask, newChat],
  );

  return (
    <ScoutContext value={value}>
      {children}
      <ScoutChat />
    </ScoutContext>
  );
}
