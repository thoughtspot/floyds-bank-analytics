import "server-only";

import type { ScoutChart } from "@/app/components/scout/protocol";

/** At most this many charts per reply. */
export const MAX_CHARTS_PER_REPLY = 3;

/** One entry of `session_updates` in a get_session_updates result. */
type SessionUpdate = {
  type?: string;
  text?: string;
  is_thinking?: boolean;
  answer_id?: string;
  answer_title?: string;
  answer_data_source_id?: string;
  iframe_url?: string;
};

/** IDs pass to the browser only if they look like IDs. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Turns a finished analysis answer into the IDs the SDK's SpotterMessage
 * embed needs. The answer's iframe_url carries the embed's session IDs; only
 * those IDs are kept, never the URL, and only for this ThoughtSpot host.
 */
function toChart(update: SessionUpdate, thoughtSpotHost: string): ScoutChart | null {
  if (update.type !== "answer" || update.is_thinking !== false) return null;
  if (!update.iframe_url || !update.answer_id || !update.answer_data_source_id) return null;
  try {
    const url = new URL(update.iframe_url);
    if (url.host !== thoughtSpotHost) return null;
    const hash = url.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash.slice(hash.indexOf("?") + 1));
    const answer = JSON.parse(update.answer_id) as { conversation_id?: string; message_id?: string };
    const chart: ScoutChart = {
      title: (update.answer_title ?? "").slice(0, 200),
      worksheetId: update.answer_data_source_id,
      sessionId: params.get("sessionId") ?? "",
      genNo: Number(params.get("genNo")),
      acSessionId: params.get("acSessionId") ?? "",
      acGenNo: Number(params.get("acGenNo")),
      convId: answer.conversation_id ?? "",
      messageId: answer.message_id ?? "",
    };
    const ids = [chart.worksheetId, chart.sessionId, chart.acSessionId, chart.convId, chart.messageId];
    if (!ids.every((id) => SAFE_ID.test(id))) return null;
    if (!Number.isInteger(chart.genNo) || !Number.isInteger(chart.acGenNo)) return null;
    return chart;
  } catch {
    return null;
  }
}

export type AnalysisUpdates = {
  /** The latest progress note ("Looking at Customer Region, Savings Growth"), for the status line. */
  note: string | null;
  /** True once the analysis has finished. */
  done: boolean;
  /** Finished answers that come with a chart, ready to send as "chart" events. */
  charts: ScoutChart[];
};

/**
 * Reads the raw text of a get_session_updates tool result, before anything
 * strips its links, into progress notes and chart IDs.
 *
 * @param raw The tool result's text, exactly as the MCP server returned it.
 * @param thoughtSpotHost The host of NEXT_PUBLIC_THOUGHTSPOT_HOST (for example
 *   "my-instance.thoughtspot.cloud"); charts from any other host are dropped.
 */
export function readAnalysisUpdates(raw: string, thoughtSpotHost: string): AnalysisUpdates {
  try {
    const result = JSON.parse(raw) as { is_done?: boolean; session_updates?: SessionUpdate[] };
    const updates = result.session_updates ?? [];
    const notes = updates
      .filter((update) => update.type === "step_notification" && update.text?.trim())
      .map((update) => update.text!.trim());
    const note = notes.at(-1) ?? null;
    return {
      note: note ? note.slice(0, 120) : null,
      done: result.is_done === true,
      charts: updates
        .map((update) => toChart(update, thoughtSpotHost))
        .filter((chart): chart is ScoutChart => chart !== null),
    };
  } catch {
    return { note: null, done: false, charts: [] };
  }
}
