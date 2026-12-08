"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { initThoughtSpot } from "./sdk";

// The SDK touches `window`, so the warm Liveboard frame loads in the browser only.
const LiveboardPrewarm = dynamic(() => import("./LiveboardPrewarm"), { ssr: false });

/**
 * Starts SDK initialization as soon as the app loads. Embeds await the same
 * shared promise from ./sdk, so they never mount before init has finished.
 */
export default function ThoughtSpotInit({ username }: { username: string }) {
  useEffect(() => {
    initThoughtSpot(username).catch((error: unknown) => {
      console.error(
        "[thoughtspot] init failed:",
        error instanceof Error ? error.message : error,
      );
    });
  }, [username]);

  return <LiveboardPrewarm username={username} />;
}
