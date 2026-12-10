import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request-guards";
import { isGuid, restClient } from "@/lib/thoughtspot/rest";
import { FETCH_ROWS } from "@/lib/table-data";

const REQUESTS_PER_MINUTE = 30;
const ONE_MINUTE_MS = 60_000;

const rateLimit = createRateLimiter(REQUESTS_PER_MINUTE, ONE_MINUTE_MS);

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(status: number, error: string, headers: HeadersInit = {}) {
  return Response.json({ error }, { status, headers: { ...NO_STORE, ...headers } });
}

/**
 * Returns the data of one visualization on a Liveboard (REST fetchLiveboardData),
 * for the "View as table" dialog. Same-origin browser requests only.
 */
export async function GET(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse(403, "Forbidden");
  }

  const { allowed, retryAfterSeconds } = rateLimit(clientKey(request));
  if (!allowed) {
    return errorResponse(429, "Too many requests", {
      "Retry-After": String(retryAfterSeconds),
    });
  }

  const params = new URL(request.url).searchParams;
  const liveboardId = params.get("liveboardId") ?? "";
  const vizId = params.get("vizId") ?? "";
  if (!isGuid(liveboardId) || !isGuid(vizId)) {
    return errorResponse(400, "Invalid request");
  }

  try {
    const api = await restClient();
    const data = await api.fetchLiveboardData({
      metadata_identifier: liveboardId,
      visualization_identifiers: [vizId],
      record_offset: 0,
      record_size: FETCH_ROWS,
    });
    return Response.json(data, { headers: NO_STORE });
  } catch (error) {
    console.error(
      "[liveboard-data]",
      error instanceof Error ? error.message : "Unknown error",
    );
    return errorResponse(502, "Unable to load the data");
  }
}
