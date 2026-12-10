import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import type {
  ScoutEvent,
  TranscriptBlock,
  TranscriptMessage,
} from "@/app/components/scout/protocol";
import { MAX_CHARTS_PER_REPLY, readAnalysisUpdates } from "@/lib/scout/answer-charts";
import { readScoutConfig } from "@/lib/scout/config";
import { connectScoutMcp, getBankingModelId } from "@/lib/scout/mcp";
import { buildSystemPrompt } from "@/lib/scout/system-prompt";

/** At most this many model calls per turn. */
const MAX_MODEL_STEPS = 40;

const STEP_LIMIT_REPLY =
  "This one took more steps than I can take in a single reply. Ask me to continue, or try a narrower question.";
const EMPTY_REPLY = "I couldn't find an answer to that in your data. Try rephrasing the question.";

/** Short, friendly status labels for tool calls. Tool names never reach the user. */
const TOOL_LABELS: Record<string, string> = {
  create_analysis_session: "Opening your data",
  send_session_message: "Asking your data",
  get_session_updates: "Analyzing",
  create_dashboard: "Building your liveboard",
  modify_dashboard: "Updating your liveboard",
  get_dashboard_status: "Finishing your liveboard",
  search_objects: "Looking through your content",
  get_data: "Reading the numbers",
  create_model_session: "Working on your data model",
  send_model_message: "Working on your data model",
  get_model_updates: "Working on your data model",
  finalize_model: "Saving your data model",
  check_connectivity: "Checking the connection",
};

function toAnthropicBlock(block: TranscriptBlock): Anthropic.ContentBlockParam {
  switch (block.type) {
    case "text":
      return { type: "text", text: block.text };
    case "tool_use":
      return { type: "tool_use", id: block.id, name: block.name, input: block.input };
    case "tool_result":
      return {
        type: "tool_result",
        tool_use_id: block.tool_use_id,
        content: block.content,
        ...(block.is_error ? { is_error: true } : {}),
      };
  }
}

function toAnthropicMessages(transcript: TranscriptMessage[]): Anthropic.MessageParam[] {
  return transcript
    .map((message): Anthropic.MessageParam => ({
      role: message.role,
      content:
        typeof message.content === "string"
          ? message.content
          : message.content
              .filter((block) => block.type !== "text" || block.text.trim())
              .map(toAnthropicBlock),
    }))
    .filter((message) => message.content.length > 0);
}

/**
 * Runs one Scout turn: answers `question` and reports every step through
 * `emit`, as the ScoutEvent stream described in protocol.ts. /api/scout calls
 * this; the chat UI renders what it emits.
 *
 * The model (through the LiteLLM proxy) calls the Spotter MCP server's tools;
 * text streamed before a tool call is narration and is discarded. The full
 * transcript, tool calls and results included, goes back to the browser.
 */
export async function runScoutTurn({
  question,
  transcript,
  emit,
  signal,
}: {
  question: string;
  transcript: TranscriptMessage[];
  emit: (event: ScoutEvent) => void;
  signal: AbortSignal;
}): Promise<void> {
  const config = readScoutConfig();

  emit({ type: "status", label: "Connecting to your data" });
  console.info("[scout] turn started");
  const mcp = await connectScoutMcp(config, signal);

  try {
    const bankingModelId = await getBankingModelId(mcp, signal);
    const system = buildSystemPrompt({ bankingModelId });
    const anthropic = new Anthropic({ baseURL: config.llm.baseUrl, apiKey: config.llm.apiKey });

    const messages = toAnthropicMessages(transcript);
    messages.push({ role: "user", content: question });
    const turn: TranscriptMessage[] = [{ role: "user", content: question }];

    const sentCharts = new Set<string>();
    let finished = false;

    for (let step = 1; step <= MAX_MODEL_STEPS && !signal.aborted; step++) {
      emit({ type: "status", label: "Thinking" });

      let streamedText = false;
      const stream = anthropic.messages.stream(
        {
          model: config.llm.model,
          max_tokens: config.llm.maxTokens,
          system,
          tools: mcp.tools,
          messages,
        },
        { signal },
      );
      stream.on("text", (delta) => {
        if (!delta) return;
        streamedText = true;
        emit({ type: "text", delta });
      });
      const message = await stream.finalMessage();

      const toolUses = message.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
      );

      if (toolUses.length === 0) {
        let text = message.content
          .filter((block): block is Anthropic.TextBlock => block.type === "text")
          .map((block) => block.text)
          .join("")
          .trim();
        if (!text) {
          text = EMPTY_REPLY;
          if (streamedText) emit({ type: "discard" });
          emit({ type: "text", delta: text });
        }
        turn.push({ role: "assistant", content: [{ type: "text", text }] });
        console.info(`[scout] answered after ${step} model step(s)`);
        finished = true;
        break;
      }

      // Text before a tool call is narration: drop it from the chat and the transcript.
      if (streamedText) emit({ type: "discard" });

      const assistantBlocks: TranscriptBlock[] = toolUses.map((block) => ({
        type: "tool_use",
        id: block.id,
        name: block.name,
        input: (block.input ?? {}) as Record<string, unknown>,
      }));
      messages.push({ role: "assistant", content: assistantBlocks.map(toAnthropicBlock) });
      turn.push({ role: "assistant", content: assistantBlocks });

      const resultBlocks: TranscriptBlock[] = [];
      for (const toolUse of toolUses) {
        emit({ type: "status", label: TOOL_LABELS[toolUse.name] ?? "Working on it" });
        console.info(`[scout] tool call: ${toolUse.name}`);

        let content: string;
        let isError = false;
        try {
          const result = await mcp.callTool(
            toolUse.name,
            (toolUse.input ?? {}) as Record<string, unknown>,
            {
              signal,
              onProgress: (label) => emit({ type: "status", label }),
            },
          );
          content = result.text;
          isError = result.isError;
        } catch (error) {
          if (signal.aborted) throw error;
          console.info(
            `[scout] tool failed: ${toolUse.name} (${error instanceof Error ? error.name : "unknown"})`,
          );
          content = "The tool call failed. Tell the user briefly; don't retry a dashboard without asking.";
          isError = true;
        }

        if (toolUse.name === "get_session_updates" && !isError) {
          // Read the raw result before anything else touches it.
          const updates = readAnalysisUpdates(content, config.thoughtSpotHost);
          if (updates.note) emit({ type: "status", label: updates.note });
          for (const chart of updates.charts) {
            if (sentCharts.size >= MAX_CHARTS_PER_REPLY) break;
            if (sentCharts.has(chart.messageId)) continue;
            sentCharts.add(chart.messageId);
            emit({ type: "chart", chart });
          }
        }

        if (isError) console.info(`[scout] tool returned an error: ${toolUse.name}`);
        resultBlocks.push({
          type: "tool_result",
          tool_use_id: toolUse.id,
          content: content || "(empty result)",
          ...(isError ? { is_error: true } : {}),
        });
      }
      messages.push({ role: "user", content: resultBlocks.map(toAnthropicBlock) });
      turn.push({ role: "user", content: resultBlocks });
    }

    if (signal.aborted) return;

    if (!finished) {
      console.info(`[scout] step limit reached (${MAX_MODEL_STEPS})`);
      emit({ type: "text", delta: STEP_LIMIT_REPLY });
      turn.push({ role: "assistant", content: [{ type: "text", text: STEP_LIMIT_REPLY }] });
    }

    emit({ type: "done", transcript: [...transcript, ...turn] });
  } finally {
    await mcp.close().catch(() => undefined);
    console.info("[scout] MCP session closed");
  }
}
