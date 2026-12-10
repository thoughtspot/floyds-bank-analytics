import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PageHeader from "../components/PageHeader";
import { ChartIcon } from "../components/icons";
import { isGuid, restClient } from "@/lib/thoughtspot/rest";

export const metadata: Metadata = {
  title: "Analytics",
};

type LiveboardSummary = {
  id: string;
  name: string;
  description: string;
  author: string;
  modified: number | null;
};

/** The Liveboards the lab user can see, most recently modified first. */
async function listLiveboards(): Promise<LiveboardSummary[]> {
  const api = await restClient();
  const results = await api.searchMetadata({
    metadata: [{ type: "LIVEBOARD" }],
    sort_options: { field_name: "MODIFIED", order: "DESC" },
    record_size: 100,
  });
  return results.flatMap((item) => {
    const id = item.metadata_id ?? "";
    if (!isGuid(id)) return [];
    const header = (item.metadata_header ?? {}) as Record<string, unknown>;
    const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
    const modified = Number(header.modified);
    return [
      {
        id,
        name: item.metadata_name || text(header.name) || "Untitled Liveboard",
        description: text(header.description),
        author: text(header.authorDisplayName) || text(header.authorName) || "Unknown author",
        modified: Number.isFinite(modified) && modified > 0 ? modified : null,
      },
    ];
  });
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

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
        <Suspense fallback={<p role="status" className="text-sm text-muted">Loading Liveboards…</p>}>
          <LiveboardList />
        </Suspense>
      </section>
    </>
  );
}

async function LiveboardList() {
  let liveboards: LiveboardSummary[];
  try {
    liveboards = await listLiveboards();
  } catch (error) {
    console.warn("[analytics] couldn't list Liveboards:", error instanceof Error ? error.message : error);
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-white p-5 text-sm text-ink">
        Your Liveboards couldn’t be loaded. The analytics service isn’t available right now, so try again in a moment.
      </p>
    );
  }

  if (liveboards.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-white p-5 text-sm text-muted">
        There are no Liveboards to show yet.
      </p>
    );
  }

  return (
    <>
      <p className="text-sm font-semibold text-muted">
        {liveboards.length} {liveboards.length === 1 ? "Liveboard" : "Liveboards"}
      </p>
      <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Liveboards">
        {liveboards.map(({ id, name, description, author, modified }) => (
          <li key={id} className="flex">
            <Link
              href={`/analytics/${id}`}
              className="group flex w-full flex-col rounded-xl border border-line bg-white p-5 transition duration-150 hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-lg hover:shadow-brand-700/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:translate-y-0 active:scale-[0.99] active:bg-brand-50"
            >
              <span className="w-fit rounded-md bg-brand-100 p-2 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
                <ChartIcon className="size-5" />
              </span>
              <h2 className="mt-4 text-lg font-bold tracking-tight text-ink group-hover:text-brand-800">
                {name}
              </h2>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted">
                {description || "No description."}
              </p>
              <dl className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                <div>
                  <dt className="sr-only">Author</dt>
                  <dd className="font-semibold">{author}</dd>
                </div>
                <div>
                  <dt className="sr-only">Last updated</dt>
                  <dd>{modified ? `Updated ${DATE.format(new Date(modified))}` : "Update date unknown"}</dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
