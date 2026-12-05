import "server-only";

import type { ScoutEvent } from "@/app/components/scout/protocol";

/**
 * The app is white-labeled: the analytics product's own names never reach the
 * browser. This is the server-side backstop for everything /api/scout
 * streams (reply text, status labels, errors); the system prompt asks the
 * model not to use these words in the first place.
 */
const REPLACEMENTS: [RegExp, string][] = [
  [/thought\s?spot/gi, "the analytics service"],
  [/spotter/gi, "Scout"],
];

/** Lower-case forms used to hold back a word that a chunk ends halfway through. */
const WORDS = ["thoughtspot", "thought spot", "spotter"];

export function whiteLabel(text: string): string {
  return REPLACEMENTS.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

/** Length of the longest end of `text` that could be the start of a hidden word. */
function partialWordAtEnd(text: string): number {
  const tail = text.slice(-12).toLowerCase();
  for (let length = Math.min(tail.length, 11); length > 0; length -= 1) {
    const end = tail.slice(-length);
    if (WORDS.some((word) => word.length > length && word.startsWith(end))) return length;
  }
  return 0;
}

/**
 * Wraps a ScoutEvent emitter so every event leaves white-labeled. Reply text
 * arrives in small chunks, so a word can be split across two of them: the end
 * of a chunk that could start a hidden word is held back until the next chunk
 * shows whether it does.
 */
export function whiteLabelEmitter(emit: (event: ScoutEvent) => void): (event: ScoutEvent) => void {
  let pending = "";

  const flush = () => {
    if (pending) emit({ type: "text", delta: whiteLabel(pending) });
    pending = "";
  };

  return (event) => {
    switch (event.type) {
      case "text": {
        pending += event.delta;
        const hold = partialWordAtEnd(pending);
        const ready = pending.slice(0, pending.length - hold);
        pending = pending.slice(pending.length - hold);
        if (ready) emit({ type: "text", delta: whiteLabel(ready) });
        return;
      }
      case "discard":
        // The streamed text was narration and is being taken back: drop the held part too.
        pending = "";
        emit(event);
        return;
      case "status":
        emit({ type: "status", label: whiteLabel(event.label) });
        return;
      case "error":
        flush();
        emit({ type: "error", message: whiteLabel(event.message) });
        return;
      case "chart":
        flush();
        emit({ ...event, chart: { ...event.chart, title: whiteLabel(event.chart.title) } });
        return;
      case "done":
        flush();
        emit(event);
        return;
    }
  };
}
