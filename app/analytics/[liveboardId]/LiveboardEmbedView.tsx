"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CustomActionTarget,
  CustomActionsPosition,
  SpotterExperienceVersion,
  type AnswerService,
  type CustomAction,
  type MessagePayload,
} from "@thoughtspot/visual-embed-sdk";
import { LiveboardEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";
import EmbedStatus from "../../components/thoughtspot/EmbedStatus";
import { liveboardPrerender } from "../../components/thoughtspot/LiveboardPrewarm";
import { useActionPolicy } from "../../components/plans/actionPolicy";
import { logEmbedError, summarizeEmbedError } from "../../components/thoughtspot/embedErrors";
import { initThoughtSpot } from "../../components/thoughtspot/sdk";
import { SPOTTER_CHAT_CONFIG, SPOTTER_VIZ_CONFIG } from "../../components/thoughtspot/theme";
import {
  FETCH_ROWS,
  tableFromAnswerService,
  tableFromEmbedAnswerData,
  tableFromLiveboardData,
  type TableResult,
} from "@/lib/table-data";
import { useRegisterLiveboardControls } from "./LiveboardControls";
import TableDialog, { type TableDialogState } from "./TableDialog";

// Module constants, so the embed's props are stable and the iframe isn't rebuilt.
// Hidden and disabled actions (Explore and TML always hidden) follow the
// pricing plan: see actionPolicy.ts.
const VIEW_AS_TABLE_ID = "view-as-table";
// A code-based custom action: in the "more" menu of every visualization.
const CUSTOM_ACTIONS: CustomAction[] = [
  {
    id: VIEW_AS_TABLE_ID,
    name: "View as table",
    position: CustomActionsPosition.MENU,
    target: CustomActionTarget.VIZ,
  },
];
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_TABLE = "This chart’s data couldn’t be shown as a table. Try again in a moment.";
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
  const [dialog, setDialog] = useState<TableDialogState>({ status: "closed" });
  // The latest Liveboard id and the newest click, read by the stable handlers.
  const liveboardIdRef = useRef(liveboardId);
  const requestRef = useRef(0);
  useEffect(() => {
    liveboardIdRef.current = liveboardId;
  }, [liveboardId]);

  const policy = useActionPolicy();
  const embedRef = useEmbedRef<typeof LiveboardEmbed>();
  const registerControls = useRegisterLiveboardControls();

  // The toolbar's Schedule, Share and Download PDF buttons act on this embed.
  useEffect(() => {
    if (!registerControls) return;
    registerControls((event) => {
      embedRef.current
        ?.trigger(event)
        ?.catch(() => console.warn(`[liveboard] ${event} could not be opened`));
    });
    return () => registerControls(null);
  }, [registerControls, embedRef]);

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

  // Only logs: the embed is never destroyed because of an error.
  const handleError = useCallback((payload: unknown) => {
    const summary = summarizeEmbedError(payload);
    logEmbedError("liveboard", summary);
  }, []);

  const closeDialog = useCallback(() => {
    requestRef.current += 1;
    setDialog({ status: "closed" });
  }, []);

  const handleCustomAction = useCallback(async (payload: MessagePayload & { answerService?: AnswerService }) => {
    const data = (payload.data ?? {}) as {
      id?: string;
      vizId?: string;
      embedAnswerData?: { name?: string };
    };
    if (data.id !== VIEW_AS_TABLE_ID) return;

    const request = ++requestRef.current;
    const title = data.embedAnswerData?.name?.trim() || "Chart data";
    setDialog({ status: "loading", title });
    const show = (state: TableDialogState) => {
      if (request === requestRef.current) setDialog(state);
    };

    try {
      let result: TableResult | null = tableFromEmbedAnswerData(payload);

      if (!result && payload.answerService) {
        try {
          result = tableFromAnswerService(await payload.answerService.fetchData(0, FETCH_ROWS));
        } catch (error) {
          console.warn("[liveboard] answerService failed:", error instanceof Error ? error.message : error);
        }
      }

      const vizId = data.vizId ?? "";
      if (!result && GUID.test(vizId)) {
        try {
          const query = new URLSearchParams({ liveboardId: liveboardIdRef.current, vizId });
          const response = await fetch(`/api/thoughtspot/liveboard-data?${query}`, { cache: "no-store" });
          if (response.ok) result = tableFromLiveboardData(await response.json(), vizId);
        } catch (error) {
          console.warn("[liveboard] liveboard data failed:", error instanceof Error ? error.message : error);
        }
      }

      show(result ? { status: "ready", title, result } : { status: "error", title, message: NO_TABLE });
    } catch (error) {
      console.warn("[liveboard] view as table failed:", error instanceof Error ? error.message : error);
      show({ status: "error", title, message: NO_TABLE });
    }
  }, []);

  if (init.status === "loading") return <EmbedStatus state="loading" />;
  if (init.status === "error") return <EmbedStatus state="error" message={init.message} />;

  return (
    <div className="relative h-full min-h-0 w-full">
      <LiveboardEmbed
        // A new plan brings new menus: remount on the plan's own warm frame.
        key={policy.key}
        ref={embedRef}
        liveboardId={liveboardId}
        preRenderConfig={liveboardPrerender(policy.key)}
        {...policy.props}
        customActions={CUSTOM_ACTIONS}
        onCustomAction={handleCustomAction}
        updatedSpotterChatPrompt
        spotterExperienceVersion={SPOTTER_VERSION}
        enableLiveboardDataCache
        enable2ColumnLayout
        spotterViz={SPOTTER_VIZ_CONFIG}
        spotterChatConfig={SPOTTER_CHAT_CONFIG}
        style={EMBED_STYLE}
        onError={handleError}
      />
      <TableDialog state={dialog} onClose={closeDialog} />
    </div>
  );
}
