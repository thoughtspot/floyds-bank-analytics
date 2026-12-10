"use client";

import dynamic from "next/dynamic";
import EmbedStatus from "../components/thoughtspot/EmbedStatus";

// The embed only runs in the browser, so it is never server rendered.
const SpotterPanel = dynamic(() => import("./SpotterPanel"), {
  ssr: false,
  loading: () => <EmbedStatus state="loading" label="Loading Scout…" />,
});

export default function SpotterLoader({ modelId }: { modelId: string }) {
  return <SpotterPanel modelId={modelId} />;
}
