import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { findModelIdByName } from "@/lib/thoughtspot/rest";
import { PRODUCT_NAME } from "../components/brand";
import PageHeader from "../components/PageHeader";
import { SparkleIcon } from "../components/icons";
import EmbedStatus from "../components/thoughtspot/EmbedStatus";
import SpotterLoader from "./SpotterLoader";

export const metadata: Metadata = {
  title: `${PRODUCT_NAME} AI`,
};

const MODEL_NAME = "Banking";

/** Looks up the Banking model on the server, then hands its id to the embed. */
async function BankingChat() {
  // Always looked up at request time: the model comes from the live analytics
  // service. (Cache Components is on, so this replaces a "dynamic" segment config.)
  await connection();
  let modelId: string | null = null;
  try {
    modelId = await findModelIdByName(MODEL_NAME);
  } catch (error) {
    console.warn("[ai] model lookup failed:", error instanceof Error ? error.message : error);
  }

  if (!modelId) {
    return (
      <EmbedStatus
        state="error"
        title="Scout couldn’t be loaded."
        message="Your banking data isn’t available right now. Check the connection settings and try again."
      />
    );
  }
  return <SpotterLoader modelId={modelId} />;
}

/**
 * A full-screen page: it fills the viewport below the sticky portal header
 * (104px tall below md, 68px from md up) and uses the compact page header, so
 * the chat area keeps as much height as possible. The footer is hidden here
 * (see isFullScreenPath in app/components/chrome.ts), so the page never scrolls.
 */
export default function BankalyticsAiPage() {
  return (
    <div className="flex h-[calc(100dvh-104px)] min-h-[480px] flex-col md:h-[calc(100dvh-68px)]">
      <PageHeader
        eyebrow="Conversational analytics"
        title={`${PRODUCT_NAME} AI`}
        description="Ask about deposits, mortgages, cards and customers across the bank’s Banking data, and get answers with charts."
        icon={<SparkleIcon className="size-7" />}
        variant="compact"
      />
      <section className="flex min-h-0 w-full flex-1 flex-col px-4 py-4 sm:px-6">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-white">
          <Suspense fallback={<EmbedStatus state="loading" label="Loading Scout…" />}>
            <BankingChat />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
