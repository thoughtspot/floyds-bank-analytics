"use client";

import dynamic from "next/dynamic";
import EmbedStatus from "../../components/thoughtspot/EmbedStatus";

// The SDK touches window, so the embed only loads in the browser.
const LiveboardEmbedView = dynamic(() => import("./LiveboardEmbedView"), {
  ssr: false,
  loading: () => <EmbedStatus state="loading" />,
});

/** The full-height area that holds the embedded Liveboard. */
export default function LiveboardFrame({
  liveboardId,
  username,
}: {
  liveboardId: string;
  username: string;
}) {
  return (
    <div className="min-h-0 flex-1 bg-surface pt-3">
      <LiveboardEmbedView liveboardId={liveboardId} username={username} />
    </div>
  );
}
