/**
 * The Liveboards behind three of the Overview's lines of business. They are
 * built on the "Banking Customer Analytics" model, not the one the Overview
 * reads its numbers from, so they are linked by GUID rather than looked up.
 */
const LINE_LIVEBOARDS = {
  current: "dc7d6816-cdeb-4665-8c49-179131f8ac14", // Current Account Transactions
  savings: "dd87273d-9a1e-44a5-9c7b-d77ef099aa27", // Savings Transactions
  cards: "017205c4-7011-4f1b-a216-678b9335e0bc", // Credit Card Transactions
} as const;

export type LiveboardLine = keyof typeof LINE_LIVEBOARDS;

/**
 * Whether the embedded Liveboard route, /analytics/[liveboardId], exists.
 * Lab step 3 builds that route and sets this to true.
 */
export const LIVEBOARD_ROUTE_READY = false;

/**
 * Where a line-of-business tile links: its own embedded Liveboard once the
 * route exists, the dashboard list until then (and for lines without one).
 */
export function lineHref(line?: LiveboardLine): string {
  return LIVEBOARD_ROUTE_READY && line ? `/analytics/${LINE_LIVEBOARDS[line]}` : "/analytics";
}
