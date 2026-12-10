import type { Metadata } from "next";
import PageHeader from "../components/PageHeader";
import { BoltIcon } from "../components/icons";
import DemoConfig from "./DemoConfig";

export const metadata: Metadata = {
  title: "Demo controls",
  robots: { index: false, follow: false },
};

/**
 * Presenter controls for the data monetization demo. Not linked from the
 * portal: open /config directly, ideally in a second tab. Settings live in
 * this browser and apply instantly to every open tab.
 */
export default function ConfigPage() {
  return (
    <>
      <PageHeader
        eyebrow="Internal · not linked from the portal"
        title="Demo controls"
        description="Set the client’s pricing plan, Scout’s question count and the relationship manager. Changes apply instantly to every open tab."
        icon={<BoltIcon className="size-7" />}
      />
      <DemoConfig />
    </>
  );
}
