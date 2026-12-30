import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/prompt-builder/chat/route";
import { auth } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { loadPrompt } from "@/lib/ai/load-prompt";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create } };
  },
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/ai/embeddings", () => ({ semanticSearch: vi.fn(), isAISearchEnabled: vi.fn() }));

interface ScriptedToolCall {
  name: string;
  arguments: string;
}

/** Imitate one streamed completion. */
async function* completion(finishReason: string, text: string, toolCalls: ScriptedToolCall[] = []) {
  if (text) yield { choices: [{ delta: { content: text }, finish_reason: null }] };
  for (const [index, call] of toolCalls.entries()) {
    yield {
      choices: [{ delta: { tool_calls: [{ index, id: `call_${index}`, function: call }] }, finish_reason: null }],
    };
  }
  yield { choices: [{ delta: {}, finish_reason: finishReason }] };
}

const setTitle = { name: "set_title", arguments: JSON.stringify({ title: "New title" }) };
const cutOffContent = { name: "set_content", arguments: '{"content":"A very long prom' };

let userCount = 0;

function post() {
  return POST(
    new NextRequest("http://localhost:3000/api/prompt-builder/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "Edit it" }],
        currentState: {
          title: "Old title",
          description: "",
          content: "Old content",
          type: "TEXT",
          tagIds: [],
          isPrivate: false,
          requiresMediaUpload: false,
        },
        availableTags: [],
        availableCategories: [],
      }),
    })
  );
}

async function chat() {
  const body = await (await post()).text();
  return body
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)));
}

const types = (events: Array<{ type: string }>) => events.map((event) => event.type);

describe("POST /api/prompt-builder/chat", () => {
  beforeEach(() => {
    create.mockReset();
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    // A new user each time keeps the in-memory rate limit out of the way
    vi.mocked(auth).mockResolvedValue({ user: { id: `user-${userCount++}` } } as never);
    vi.mocked(getConfig).mockResolvedValue({ features: { aiGeneration: true } } as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the output settings from the prompt file", async () => {
    const { modelParameters } = loadPrompt("src/app/api/prompt-builder/chat/prompt-builder-agent.prompt.yml");
    create.mockResolvedValueOnce(completion("stop", "Hi"));

    await chat();

    expect(modelParameters?.maxTokens).toBe(16000);
    expect(create.mock.calls[0][0]).toMatchObject({
      temperature: modelParameters?.temperature,
      max_tokens: modelParameters?.maxTokens,
    });
  });

  it("completes an ordinary edit without a warning", async () => {
    create
      .mockResolvedValueOnce(completion("tool_calls", "", [setTitle]))
      .mockResolvedValueOnce(completion("stop", "Done"));

    const events = await chat();

    expect(types(events)).toEqual(["tool_call", "text", "state", "done"]);
    expect(events[0].state.title).toBe("New title");
    expect(events[2].state.title).toBe("New title");
  });

  it("warns and keeps completed changes when a later tool call is cut off", async () => {
    create.mockResolvedValueOnce(completion("length", "", [setTitle, cutOffContent]));

    const events = await chat();

    expect(types(events)).toEqual(["tool_call", "warning", "state", "done"]);
    expect(events[1].code).toBe("output_limit");
    expect(events[2].state).toMatchObject({ title: "New title", content: "Old content" });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("warns when a text-only response is cut off", async () => {
    create.mockResolvedValueOnce(completion("length", "Here is the"));

    expect(types(await chat())).toEqual(["text", "warning", "state", "done"]);
  });

  it("answers a malformed tool call so the model can retry", async () => {
    create
      .mockResolvedValueOnce(completion("tool_calls", "", [cutOffContent]))
      .mockResolvedValueOnce(completion("stop", "Sorry"));

    expect(types(await chat())).toEqual(["text", "state", "done"]);
    const toolMessage = create.mock.calls[1][0].messages.at(-1);
    expect(toolMessage).toMatchObject({ role: "tool", tool_call_id: "call_0" });
    expect(JSON.parse(toolMessage.content).success).toBe(false);
  });

  it("sends completed changes before reporting an API error", async () => {
    create
      .mockResolvedValueOnce(completion("tool_calls", "", [setTitle]))
      .mockRejectedValueOnce(new Error("API error"));

    const events = await chat();

    expect(types(events)).toEqual(["tool_call", "state", "error"]);
    expect(events[1].state.title).toBe("New title");
  });

  it("reports an error, not success, when tool calls keep failing", async () => {
    create.mockImplementation(async () => completion("tool_calls", "", [cutOffContent]));

    expect(types(await chat())).toEqual(["error"]);
    expect(create).toHaveBeenCalledTimes(10);
  });

  it("keeps completed changes when later tool calls keep failing", async () => {
    create
      .mockImplementation(async () => completion("tool_calls", "", [cutOffContent]))
      .mockResolvedValueOnce(completion("tool_calls", "", [setTitle]));

    const events = await chat();

    expect(types(events)).toEqual(["tool_call", "state", "error"]);
    expect(events[1].state.title).toBe("New title");
  });

  it("does not leave an unhandled rejection when the client disconnects", async () => {
    const onUnhandled = vi.fn();
    process.on("unhandledRejection", onUnhandled);
    let failRequest: (error: Error) => void = () => {};
    create
      .mockResolvedValueOnce(completion("tool_calls", "", [setTitle]))
      .mockReturnValueOnce(new Promise((_, reject) => (failRequest = reject)));

    const reader = (await post()).body!.getReader();
    await reader.read();
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    await reader.cancel();
    failRequest(new Error("API error"));
    await new Promise((resolve) => setTimeout(resolve, 20));

    process.off("unhandledRejection", onUnhandled);
    expect(onUnhandled).not.toHaveBeenCalled();
  });
});
