"use client";

import { useMemo } from "react";
import { Action } from "@thoughtspot/visual-embed-sdk";
import {
  FEATURE_ORDER,
  FEATURES,
  PLAN_ORDER,
  planHasFeature,
  planLabel,
  useGating,
  useUsage,
  type FeatureId,
  type PlanId,
} from "./plans";

/**
 * Removed from every embedded Liveboard on every plan: Explore (the
 * per-visualization analysis, Action.AskAi, stays) and every TML action.
 */
const HIDDEN: Action[] = [
  Action.Explore,
  Action.TML,
  Action.ExportTML,
  Action.ImportTML,
  Action.UpdateTML,
  Action.EditTML,
];

/** The analytics actions each plan feature controls. */
const GATED: Record<FeatureId, Action[]> = {
  export: [
    Action.Download,
    Action.DownloadAsPng,
    Action.DownloadAsCsv,
    Action.DownloadAsXlsx,
    Action.DownloadAsPdf,
    Action.DownloadLiveboard,
    Action.DownloadLiveboardAsContinuousPDF,
    Action.DownloadLiveboardAsA4Pdf,
    Action.DownloadLiveboardAsXlsx,
    Action.DownloadLiveboardAsCsv,
  ],
  share: [Action.Share, Action.ShareViz],
  schedule: [Action.Schedule, Action.SchedulesList],
  alerts: [Action.CreateMonitor, Action.ManageMonitor],
  sync: [
    Action.SyncToSheets,
    Action.SyncToOtherApps,
    Action.SyncToSlack,
    Action.SyncToTeams,
    Action.ManagePipelines,
  ],
  insights: [Action.SpotIQAnalyze],
};

export type ActionPolicy = {
  /** Changes with the plan and gating: key the embed (and its warm frame) on it. */
  key: string;
  props: {
    hiddenActions: Action[];
    disabledActions?: Action[];
    disabledActionReason?: string;
  };
};

/**
 * The Liveboard action settings for a plan. Features the plan doesn't include
 * stay in the menus but greyed out (disabledActions), with a tooltip naming the
 * plan that unlocks them: a reason to upgrade, where a hidden action would be
 * invisible. A disabled action can't be clicked, so the portal's own toolbar
 * buttons (GatedButton) are where the upgrade flow opens.
 */
export function actionPolicy(plan: PlanId, gating: boolean): ActionPolicy {
  const locked = FEATURE_ORDER.filter((feature) => !planHasFeature(plan, feature, gating));
  const disabledActions = locked.flatMap((feature) => GATED[feature]);
  // One tooltip for every disabled action: the lowest plan that unlocks one.
  const next = locked
    .map((feature) => FEATURES[feature].plan)
    .sort((a, b) => PLAN_ORDER.indexOf(a) - PLAN_ORDER.indexOf(b))[0];

  return {
    key: `${plan}-${gating ? "gated" : "open"}`,
    props: {
      hiddenActions: HIDDEN,
      ...(disabledActions.length
        ? {
            disabledActions,
            disabledActionReason: `Upgrade to the ${planLabel(next ?? plan)} or higher to unlock this.`,
          }
        : {}),
    },
  };
}

/** actionPolicy for the current plan, stable until the plan or gating changes. */
export function useActionPolicy(): ActionPolicy {
  const { plan } = useUsage();
  const gating = useGating();
  return useMemo(() => actionPolicy(plan, gating), [plan, gating]);
}
