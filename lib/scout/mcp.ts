import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { ScoutConfig } from "@/lib/scout/config";
import { getThoughtSpotToken } from "@/lib/thoughtspot/token-service";

/**
 * MCP client for the Spotter MCP server (Spotter 3 tools). One connection per
 * Scout turn: the trusted-auth token goes in "Authorization: Bearer <token>"
 * and the instance host in "x-ts-host", as the bearer-token endpoint expects.
 */

/** Long-running tools (get_session_updates, create_dashboard) may take a while. */
const TOOL_TIMEOUT_MS = 180_000;
const MAX_PROGRESS_LENGTH = 120;

/**
 * Every tool the Spotter 3 MCP server documents, with the documented reason
 * it can be missing. Used only to report tools the server withholds.
 */
const DOCUMENTED_TOOLS: Record<string, string> = {
  create_analysis_session: "core analysis tool",
  send_session_message: "core analysis tool",
  get_session_updates: "core analysis tool",
  create_dashboard: "core dashboard tool",
  modify_dashboard: "core dashboard tool",
  get_dashboard_status: "core dashboard tool",
  search_objects: "core search tool",
  get_data: "listed only for users with the privilege to download data",
  create_model_session: "listed only for users who can manage data and create or edit data models",
  send_model_message: "listed only for users who can manage data and create or edit data models",
  get_model_updates: "listed only for users who can manage data and create or edit data models",
  finalize_model: "listed only for users who can manage data and create or edit data models",
  list_orgs: "available on OAuth endpoints only, not on bearer-token connections",
  switch_org: "available on OAuth endpoints only, not on bearer-token connections",
  check_connectivity: "connectivity check",
};

export type McpToolResult = {
  /** The tool result's text, exactly as the server returned it. */
  text: string;
  isError: boolean;
};

export type ScoutMcp = {
  /** Every tool the server lists, shaped as Anthropic tools. */
  tools: Anthropic.Tool[];
  callTool(
    name: string,
    input: Record<string, unknown>,
    options: { signal: AbortSignal; onProgress?: (message: string) => void },
  ): Promise<McpToolResult>;
  close(): Promise<void>;
};

let withheldToolsReported = false;

/**
 * Logs (once per server process) any documented tool the server did not list,
 * with the reason the server gives in the list result's metadata, if any.
 */
function reportWithheldTools(listed: Set<string>, meta: unknown) {
  if (withheldToolsReported) return;
  withheldToolsReported = true;
  const serverReasons = new Map<string, string>();
  if (typeof meta === "object" && meta !== null) {
    for (const value of Object.values(meta as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      for (const entry of value) {
        if (typeof entry !== "object" || entry === null) continue;
        const { name, reason } = entry as Record<string, unknown>;
        if (typeof name === "string" && typeof reason === "string") {
          serverReasons.set(name, reason.slice(0, 200));
        }
      }
    }
  }
  const withheld = new Set([
    ...Object.keys(DOCUMENTED_TOOLS).filter((name) => !listed.has(name)),
    ...serverReasons.keys(),
  ]);
  for (const name of withheld) {
    const reason = serverReasons.get(name);
    console.info(
      reason
        ? `[scout] MCP tool withheld: ${name} (server: ${reason})`
        : `[scout] MCP tool withheld: ${name} (the server gave no reason; documented: ${DOCUMENTED_TOOLS[name] ?? "unknown"})`,
    );
  }
}

function toAnthropicTool(tool: {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}): Anthropic.Tool {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { $schema, ...schema } = tool.inputSchema;
  return {
    name: tool.name,
    description: tool.description ?? "",
    input_schema: { ...schema, type: "object" } as Anthropic.Tool.InputSchema,
  };
}

function resultText(result: Record<string, unknown>): string {
  const content = Array.isArray(result.content) ? result.content : [];
  const text = content
    .filter(
      (block): block is { type: "text"; text: string } =>
        typeof block === "object" &&
        block !== null &&
        (block as { type?: unknown }).type === "text" &&
        typeof (block as { text?: unknown }).text === "string",
    )
    .map((block) => block.text)
    .join("\n");
  if (text) return text;
  if (result.structuredContent !== undefined) return JSON.stringify(result.structuredContent);
  return "";
}

/** Connects to config.mcpUrl and loads every tool the server lists. */
export async function connectScoutMcp(config: ScoutConfig, signal: AbortSignal): Promise<ScoutMcp> {
  const { token } = await getThoughtSpotToken();
  const transport = new StreamableHTTPClientTransport(config.mcpUrl, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-ts-host": config.thoughtSpotHost,
      },
    },
  });
  const client = new Client({ name: "bankalytics-scout", version: "1.0.0" });
  await client.connect(transport, { signal });

  try {
    const listed: Awaited<ReturnType<Client["listTools"]>>["tools"] = [];
    let cursor: string | undefined;
    let meta: unknown;
    do {
      const page = await client.listTools(cursor ? { cursor } : undefined, { signal });
      listed.push(...page.tools);
      meta ??= page._meta;
      cursor = page.nextCursor;
    } while (cursor);

    reportWithheldTools(new Set(listed.map((tool) => tool.name)), meta);
    console.info(`[scout] MCP connected, ${listed.length} tools loaded`);

    return {
      tools: listed.map(toAnthropicTool),
      async callTool(name, input, { signal: callSignal, onProgress }) {
        const result = await client.callTool({ name, arguments: input }, undefined, {
          signal: callSignal,
          timeout: TOOL_TIMEOUT_MS,
          resetTimeoutOnProgress: true,
          onprogress: (progress) => {
            const message = progress.message?.trim();
            if (message && onProgress) onProgress(message.slice(0, MAX_PROGRESS_LENGTH));
          },
        });
        return {
          text: resultText(result as Record<string, unknown>),
          isError: result.isError === true,
        };
      },
      async close() {
        try {
          await transport.terminateSession();
        } catch {
          // The server may not support explicit session termination.
        }
        await client.close();
      },
    };
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

let bankingModelId: string | undefined;
let bankingModelLookup: Promise<string | null> | undefined;

/**
 * The ID of the model named "Banking", looked up once with search_objects and
 * cached in memory. Returns null if the lookup fails, so the caller can fall
 * back to letting the model make that one exact search itself.
 */
export async function getBankingModelId(mcp: ScoutMcp, signal: AbortSignal): Promise<string | null> {
  if (bankingModelId) return bankingModelId;
  bankingModelLookup ??= (async () => {
    try {
      const result = await mcp.callTool(
        "search_objects",
        { query: "Banking", types: ["WORKSHEET"] },
        { signal },
      );
      if (result.isError) {
        console.info("[scout] Banking model lookup failed (tool error); the model will search for it");
        return null;
      }
      const body = JSON.parse(result.text) as {
        results?: { object_id?: unknown; title?: unknown; type?: unknown }[];
      };
      const match = (body.results ?? []).find(
        (item) => item.title === "Banking" && item.type === "WORKSHEET" && typeof item.object_id === "string",
      );
      if (!match) {
        console.info("[scout] Banking model lookup found no exact match; the model will search for it");
        return null;
      }
      bankingModelId = match.object_id as string;
      console.info("[scout] Banking model ID looked up and cached");
      return bankingModelId;
    } catch (error) {
      // Log the error type only, never the result or the error's details.
      console.info(
        `[scout] Banking model lookup failed (${error instanceof Error ? error.name : "unknown"}); the model will search for it`,
      );
      return null;
    } finally {
      bankingModelLookup = undefined;
    }
  })();
  return bankingModelLookup;
}
