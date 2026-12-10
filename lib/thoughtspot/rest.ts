import "server-only";

import { ThoughtSpotRestApi, createBearerAuthenticationConfig } from "@thoughtspot/rest-api-sdk";
import { getThoughtSpotToken } from "./token-service";

const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a ThoughtSpot object GUID, such as a Liveboard or model ID. */
export function isGuid(value: string): boolean {
  return GUID_PATTERN.test(value);
}

/**
 * A REST API v2 client that calls ThoughtSpot as the lab user, with a
 * trusted-auth bearer token from the token service. Server only: the token
 * never reaches the browser.
 */
export async function restClient(): Promise<ThoughtSpotRestApi> {
  const { token, thoughtspotUrl } = await getThoughtSpotToken();
  const host = process.env.NEXT_PUBLIC_THOUGHTSPOT_HOST?.trim() || thoughtspotUrl;
  return new ThoughtSpotRestApi(createBearerAuthenticationConfig(new URL(host).origin, async () => token));
}

/**
 * Finds a data model (a model or worksheet, "LOGICAL_TABLE" in the REST API)
 * by its exact name, as the lab user sees it. Returns its GUID, or null.
 */
export async function findModelIdByName(name: string): Promise<string | null> {
  const api = await restClient();
  const results = await api.searchMetadata({
    metadata: [{ type: "LOGICAL_TABLE", name_pattern: name }],
    record_size: 50,
  });
  // name_pattern is a partial match, so keep only the exact name.
  const match = results.find((item) => item.metadata_name === name && isGuid(item.metadata_id ?? ""));
  return match?.metadata_id ?? null;
}
