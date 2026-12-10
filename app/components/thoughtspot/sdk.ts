import "client-only";
import { LIVEBOARD_LAYOUT_RULES } from "./layout-rules";

const TOKEN_ROUTE = "/api/thoughtspot/token";

/**
 * Fetches a newly minted ThoughtSpot token from this app's server, which gets
 * it from the token service, so no credentials reach the browser beyond the
 * short-lived token itself.
 */
async function fetchToken(): Promise<string> {
  const response = await fetch(TOKEN_ROUTE, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Token request failed: ${response.status}`);
  }
  const { token } = (await response.json()) as { token: string };
  return token;
}

// The token from initThoughtSpot's early check, handed to the SDK as its first
// token so that a page load mints one token rather than two. Used only once.
let firstToken: string | null = null;

/**
 * Passed to the SDK as `getAuthToken`. The SDK calls it only when it has no
 * token or the one it holds has stopped working, so every call after the first
 * returns a new token: handing back the same token makes the SDK fail with a
 * "duplicate token" error.
 */
export async function getAuthToken(): Promise<string> {
  if (firstToken) {
    const token = firstToken;
    firstToken = null;
    return token;
  }
  return fetchToken();
}

// Kept on globalThis rather than in a module variable so that a hot reload of
// this file in development can't run init() a second time.
const state = globalThis as typeof globalThis & {
  __thoughtSpotInit?: Promise<void> | null;
};

/**
 * Initializes the Visual Embed SDK exactly once for the whole app and returns
 * a promise that resolves when it is ready. Every caller shares the same
 * promise, so embeds can await it no matter which component mounts first.
 * If initialization fails, the next call tries again.
 */
export function initThoughtSpot(username: string): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("The analytics embed only runs in the browser."));
  }

  state.__thoughtSpotInit ??= (async () => {
    const thoughtSpotHost = process.env.NEXT_PUBLIC_THOUGHTSPOT_HOST;
    if (!thoughtSpotHost) {
      throw new Error("NEXT_PUBLIC_THOUGHTSPOT_HOST is not set in .env.local.");
    }
    if (!username) {
      throw new Error("TS_USERNAME is not set in .env.local.");
    }
    // Fail early, with a readable error, if the token service can't issue a token.
    // The token is kept as the SDK's first one rather than wasted.
    firstToken = await fetchToken();

    // Imported here because the SDK warns when loaded during server rendering.
    const { AuthType, init } = await import("@thoughtspot/visual-embed-sdk");
    init({
      thoughtSpotHost,
      authType: AuthType.TrustedAuthTokenCookieless,
      username,
      getAuthToken,
      customizations: { style: { customCSS: { rules_UNSTABLE: LIVEBOARD_LAYOUT_RULES } } },
    });
  })().catch((error: unknown) => {
    state.__thoughtSpotInit = null;
    throw error;
  });

  return state.__thoughtSpotInit;
}

/**
 * Resolves once the SDK is initialized (ThoughtSpotInit starts that when the
 * app loads). For embeds that don't know the lab username themselves.
 */
export function thoughtSpotReady(): Promise<void> {
  return state.__thoughtSpotInit ?? Promise.reject(new Error("The analytics service hasn't started."));
}
