import "server-only";

import type { ScoutEvent, TranscriptMessage } from "@/app/components/scout/protocol";

const NOT_CONNECTED_REPLY =
  "Scout isn't connected yet. Once the MCP integration is in place, I'll answer questions about the bank's data here.";

/**
 * Runs one Scout turn: answers `question` and reports every step through
 * `emit`, as the ScoutEvent stream described in protocol.ts. /api/scout calls
 * this; the chat UI renders what it emits.
 *
 * Placeholder: lab step 1 replaces this with the real agent loop (an LLM that
 * calls the Spotter MCP server's tools). Keep the signature.
 */
export async function runScoutTurn({
  question,
  transcript,
  emit,
}: {
  question: string;
  transcript: TranscriptMessage[];
  emit: (event: ScoutEvent) => void;
  signal: AbortSignal;
}): Promise<void> {
  emit({ type: "text", delta: NOT_CONNECTED_REPLY });
  emit({
    type: "done",
    transcript: [
      ...transcript,
      { role: "user", content: question },
      { role: "assistant", content: NOT_CONNECTED_REPLY },
    ],
  });
}
