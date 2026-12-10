import "server-only";

import { connection } from "next/server";
import { findModelIdByName, restClient } from "@/lib/thoughtspot/rest";
import { buildSignals } from "./signals";
import { isRegion } from "./types";
import type { MonthPoint, OverviewData, Region } from "./types";

export { REGIONS, isRegion } from "./types";
export type { MonthPoint, OverviewData, Region } from "./types";

const MODEL_NAME = "Banking";
const CACHE_TTL_MS = 5 * 60 * 1000;

type Row = (string | number)[];

/** Each region's result (key "all" for no filter), kept in memory for 5 minutes. */
const cache = new Map<string, { at: number; data: OverviewData }>();

/**
 * One search string per section of the OverviewData contract. Every query is
 * filtered to the region except `regions`, which always covers every region.
 * The monthly balance columns average by default, so they ask for sums.
 */
function searchStrings(region: Region | null) {
  const filter = region ? ` [Customer Region] = '${region}'` : "";
  return {
    monthly:
      "sum [Monthly Checking Balance] sum [Monthly Savings Balance] " +
      "sum [Monthly Credit Card (Advantage) Balance] sum [Monthly Credit Card (Platinum) Balance] " +
      "[Statement Date].monthly" +
      filter,
    totals:
      "[Number of Customers] sum [Current Checking Balance] sum [Current Savings Balance] " +
      "sum [Current Mortgage Loan Balance (Monthly)] sum [Current IRA Balance] " +
      "sum [Current Credit Card (Advantage) Balance] sum [Current Credit Card (Platinum) Balance] " +
      "average [Customer Credit Score] sum [Number of Products]" +
      filter,
    regions: "[Customer Region] [Number of Customers] sum [Current Checking Balance] sum [Current Savings Balance]",
    products: "[Product] [Number of Customers]" + filter,
    ageGroups: "[Customer Age Group] [Number of Customers] sum [Current Savings Balance]" + filter,
    creditRatings: "[Customer Credit Rating] [Number of Customers]" + filter,
  };
}

/** Runs one search against the model and returns its rows, checking the column count. */
async function search(modelId: string, queryString: string, columns: number): Promise<Row[]> {
  const api = await restClient();
  let response;
  try {
    response = await api.searchData({
      query_string: queryString,
      logical_table_identifier: modelId,
      data_format: "COMPACT",
      record_size: 1000,
    });
  } catch (error) {
    throw new Error("A query to the analytics service failed.", { cause: error });
  }
  const content = response.contents?.[0];
  if (!content || content.column_names.length !== columns) {
    throw new Error("The analytics service returned an unexpected result.");
  }
  return content.data_rows as Row[];
}

const num = (value: string | number | undefined): number => Number(value);
const text = (value: string | number | undefined): string => String(value ?? "");
/** Age-group and credit-rating labels carry sort prefixes, e.g. "a) 18-24". */
const stripPrefix = (label: string): string => label.replace(/^[a-z]\)\s*/i, "");
/** Month buckets come back as epoch seconds; the contract wants milliseconds. */
const toMs = (value: number): number => (value < 1e11 ? value * 1000 : value);

async function loadOverview(region: Region | null): Promise<OverviewData> {
  const modelId = await findModelIdByName(MODEL_NAME).catch((error: unknown) => {
    throw new Error("Couldn't reach the analytics service.", { cause: error });
  });
  if (!modelId) throw new Error(`Couldn't find the ${MODEL_NAME} data model.`);

  const q = searchStrings(region);
  const [monthlyRows, totalsRows, regionRows, productRows, ageRows, ratingRows] = await Promise.all([
    search(modelId, q.monthly, 5),
    search(modelId, q.totals, 9),
    search(modelId, q.regions, 4),
    search(modelId, q.products, 2),
    search(modelId, q.ageGroups, 3),
    search(modelId, q.creditRatings, 2),
  ]);

  const monthly: MonthPoint[] = monthlyRows
    .map((row) => ({
      month: toMs(num(row[0])),
      checking: num(row[1]),
      savings: num(row[2]),
      cards: num(row[3]) + num(row[4]),
    }))
    .filter((point) => Number.isFinite(point.month))
    .sort((a, b) => a.month - b.month);

  const t = totalsRows[0] ?? [];
  const totals: OverviewData["totals"] = {
    customers: num(t[0]),
    checking: num(t[1]),
    savings: num(t[2]),
    mortgage: num(t[3]),
    ira: num(t[4]),
    cardAdvantage: num(t[5]),
    cardPlatinum: num(t[6]),
    creditScore: num(t[7]),
    products: num(t[8]),
  };

  const regions = regionRows
    .map((row) => ({ region: text(row[0]), customers: num(row[1]), checking: num(row[2]), savings: num(row[3]) }))
    .sort((a, b) => b.checking + b.savings - (a.checking + a.savings));

  const products = productRows
    .map((row) => ({ product: text(row[0]), customers: num(row[1]) }))
    .sort((a, b) => b.customers - a.customers);

  const ageGroups = ageRows
    .map((row) => ({ value: text(row[0]), customers: num(row[1]), savings: num(row[2]) }))
    .sort((a, b) => a.value.localeCompare(b.value))
    .map(({ value, customers, savings }) => ({ group: stripPrefix(value), customers, savings }));

  const creditRatings = ratingRows
    .map((row) => ({ value: text(row[0]), customers: num(row[1]) }))
    .sort((a, b) => a.value.localeCompare(b.value))
    .map(({ value, customers }) => ({ rating: stripPrefix(value), value, customers }));

  const asOf = monthly.at(-1)?.month;
  if (asOf === undefined) throw new Error("No monthly figures came back for this selection.");

  const figures = { monthly, totals, regions, creditRatings };
  return {
    source: "live",
    region,
    asOf,
    monthly,
    totals,
    regions,
    products,
    ageGroups,
    creditRatings,
    signals: buildSignals(figures),
  };
}

/**
 * Returns the Overview page's figures for a region (null means all regions),
 * live from the "Banking" model via the REST API searchData endpoint, as the
 * lab user. Six searches run in parallel, one per section of the contract;
 * each region's result is cached in memory for 5 minutes. Throws if a query
 * fails, so the page shows its error state.
 */
export async function getOverviewData(region: Region | null): Promise<OverviewData> {
  // Request-time data: keeps this out of the prerendered static shell.
  await connection();
  const safeRegion = region !== null && isRegion(region) ? region : null;
  const key = safeRegion ?? "all";
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.data;

  const data = await loadOverview(safeRegion);
  cache.set(key, { at: now, data });
  return data;
}
