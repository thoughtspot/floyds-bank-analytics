import type { Metadata } from "next";
import type { CSSProperties } from "react";
import PageHeader from "../components/PageHeader";
import { ChartIcon } from "../components/icons";

export const metadata: Metadata = {
  title: "Analytics",
};

/**
 * The Analytics page before any Liveboards are connected: four empty slots,
 * drawn as an unbuilt wireframe (no fills, no brand colour, a construction
 * hatch) with the Overview's redline annotations, so it reads at a glance as
 * "not built yet". Lab prompt 3 replaces these placeholder tiles with the
 * Liveboards the signed-in user can see.
 */

/** Annotation colour: the "designer's redline", shared with the Overview spec. */
const INK = "#6d3fd1";
/** Wireframe stroke. */
const WIRE = "#b9c0bc";

type Preview = "bars" | "line" | "donut" | "table";

const DASHBOARDS: readonly {
  id: string;
  title: string;
  description: string;
  area: string;
  preview: Preview;
}[] = [
  {
    id: "LB-01",
    title: "Portfolio Overview",
    description: "Balances, income, and growth across every line of business.",
    area: "Group",
    preview: "bars",
  },
  {
    id: "LB-02",
    title: "Credit Card Performance",
    description: "Spend by category, revolve rates, rewards, and arrears.",
    area: "Cards",
    preview: "line",
  },
  {
    id: "LB-03",
    title: "Deposit Trends",
    description: "Current account and savings inflows, outflows, and rate sensitivity.",
    area: "Deposits",
    preview: "donut",
  },
  {
    id: "LB-04",
    title: "Customer Segments",
    description: "Household profitability, product holding, and churn risk.",
    area: "Customers",
    preview: "table",
  },
];

/** Diagonal construction hatch, drawn behind each empty thumbnail. */
const HATCH: CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(-45deg, transparent 0 9px, rgba(120,130,125,0.13) 9px 10px)",
};

const rise = (step: number): CSSProperties => ({ ["--rise-delay" as string]: `${step * 70}ms` });

export default function AnalyticsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Dashboards"
        title="Analytics"
        description="Explore curated Liveboards across current accounts, savings, cards, lending, and customers."
        icon={<ChartIcon className="size-7" />}
      />
      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted">
            <UnpluggedIcon className="size-4" />0 Liveboards connected
            <span className="font-normal text-muted/70">· {DASHBOARDS.length} placeholders</span>
          </p>
          <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: INK }}>
            <span className="size-1.5 animate-pulse rounded-full" style={{ background: INK }} />
            Your Liveboards will appear here once your data is connected
          </p>
        </div>

        <div className="mt-4 rounded-2xl border border-dashed border-[#cdbdf3] bg-[#fbfaff] bg-[radial-gradient(circle,#e4dcfa_1px,transparent_1px)] [background-size:18px_18px] p-3 sm:p-5">
          <ul
            className="grid gap-x-5 gap-y-8 pt-2 sm:grid-cols-2"
            aria-label="Placeholder Liveboards"
          >
            {DASHBOARDS.map(({ id, title, description, area, preview }, index) => (
              <li
                key={id}
                aria-label={`${title}: placeholder, not connected`}
                // A grey dashed outline: an empty slot, not a card.
                style={{ ...rise(index), borderColor: WIRE }}
                className="motion-rise relative flex flex-col rounded-xl border-2 border-dashed bg-white/80"
              >
                {/* Frame label, as in a design tool. */}
                <span
                  className="absolute -top-2.5 left-4 rounded px-1.5 py-px font-mono text-[10px] font-bold tracking-wide text-white"
                  style={{ background: INK }}
                >
                  {id}
                </span>
                <span className="absolute -top-2.5 right-4 inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-px text-[10px] font-semibold text-muted ring-1 ring-line">
                  <span className="size-1.5 rounded-full ring-1 ring-muted" />
                  Not connected
                </span>

                <div
                  aria-hidden="true"
                  className="m-3 mb-0 flex h-36 items-end rounded-t-lg px-6 pt-6"
                  style={HATCH}
                >
                  <WireframePreview kind={preview} />
                </div>
                <div
                  className="flex flex-1 flex-col border-t-2 border-dashed p-5"
                  style={{ borderColor: WIRE }}
                >
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted/80">
                    {area}
                  </p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight text-muted">{title}</h2>
                  <p className="mt-2 text-sm text-muted/80 italic">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

/** An outline-only sketch of the kind of Liveboard the slot is for: no fills, no colour. */
function WireframePreview({ kind }: { kind: Preview }) {
  const frame = "h-full w-full rounded-t-md border-2 border-b-0 border-dashed bg-white/70";
  const dashed = { stroke: WIRE, strokeWidth: 2, strokeDasharray: "5 4", fill: "none" } as const;
  if (kind === "bars") {
    return (
      <div className={`${frame} flex items-end gap-2 px-5 pt-5`} style={{ borderColor: WIRE }}>
        {[46, 62, 54, 78, 70, 88, 96].map((height, index) => (
          <span
            key={index}
            className="flex-1 rounded-t border-2 border-b-0 border-dashed"
            style={{ height: `${height}%`, borderColor: WIRE }}
          />
        ))}
      </div>
    );
  }
  if (kind === "line") {
    return (
      <div className={`${frame} px-4 pt-4`} style={{ borderColor: WIRE }}>
        <svg viewBox="0 0 200 80" preserveAspectRatio="none" className="h-full w-full">
          <path
            d="M0 70 L30 58 L60 62 L90 40 L120 44 L150 24 L200 12"
            {...dashed}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    );
  }
  if (kind === "donut") {
    return (
      <div className={`${frame} flex items-center gap-6 px-6 pt-4`} style={{ borderColor: WIRE }}>
        <svg viewBox="0 0 42 42" className="size-20">
          <circle cx="21" cy="21" r="15.9" {...dashed} strokeWidth={5} />
        </svg>
        <div className="flex-1 space-y-2.5">
          {[90, 64, 40].map((width, index) => (
            <span
              key={index}
              className="block h-2 rounded-full border border-dashed"
              style={{ width: `${width}%`, borderColor: WIRE }}
            />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={`${frame} space-y-3 px-5 pt-5`} style={{ borderColor: WIRE }}>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center gap-3">
          <span
            className="h-2 w-1/3 rounded-full border border-dashed"
            style={{ borderColor: WIRE }}
          />
          <span
            className="h-2 flex-1 rounded-full border border-dashed"
            style={{ borderColor: WIRE }}
          />
          <span
            className="h-2 w-12 rounded-full border border-dashed"
            style={{ borderColor: WIRE }}
          />
        </div>
      ))}
    </div>
  );
}

/** A plug with its cable cut: nothing is connected yet. */
function UnpluggedIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M9 2v4M15 2v4M7 6h10v4a5 5 0 0 1-10 0V6zM12 15v2M12 20v2M3 3l18 18" />
    </svg>
  );
}
