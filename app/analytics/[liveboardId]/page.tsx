import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightIcon } from "../../components/icons";
import EmbedStatus from "../../components/thoughtspot/EmbedStatus";
import { isGuid } from "@/lib/thoughtspot/rest";
import { LiveboardActions, LiveboardControlsProvider } from "./LiveboardControls";
import LiveboardFrame from "./LiveboardFrame";

export const metadata: Metadata = {
  title: "Liveboard",
};

/**
 * Full-screen page: it is exactly the viewport below the sticky portal header
 * (104px tall below md, 68px from md up), and the footer is hidden here (see
 * isFullScreenPath in app/components/chrome.ts), so the page never scrolls.
 */
const PAGE = "flex h-[calc(100dvh-104px)] min-h-[480px] flex-col md:h-[calc(100dvh-68px)]";

export default function LiveboardPage({ params }: PageProps<"/analytics/[liveboardId]">) {
  return (
    <div className={PAGE}>
      <LiveboardControlsProvider>
        <Toolbar />
        <Suspense
          fallback={
            <div className="min-h-0 flex-1 bg-surface pt-3">
              <EmbedStatus state="loading" />
            </div>
          }
        >
          <LiveboardContent params={params} />
        </Suspense>
      </LiveboardControlsProvider>
    </div>
  );
}

async function LiveboardContent({ params }: { params: PageProps<"/analytics/[liveboardId]">["params"] }) {
  const { liveboardId } = await params;
  if (!isGuid(liveboardId)) notFound();
  // TS_USERNAME isn't available in the browser, so it is passed down as a prop.
  const username = process.env.TS_USERNAME ?? "";
  return <LiveboardFrame liveboardId={liveboardId} username={username} />;
}

/** Back to the list, and the plan-gated Schedule, Share and Download PDF buttons. */
function Toolbar() {
  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
      <Link
        href="/analytics"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-900"
      >
        <ArrowRightIcon className="size-4 rotate-180" />
        All Liveboards
      </Link>
      <LiveboardActions />
    </div>
  );
}
