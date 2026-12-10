import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import EmbedStatus from "../../components/thoughtspot/EmbedStatus";
import { isGuid } from "@/lib/thoughtspot/rest";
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
      <Suspense
        fallback={
          <div className="min-h-0 flex-1 bg-surface pt-3">
            <EmbedStatus state="loading" />
          </div>
        }
      >
        <LiveboardContent params={params} />
      </Suspense>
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
