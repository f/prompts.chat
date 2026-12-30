import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PromptBuilder } from "@/components/prompts/prompt-builder";

const state = {
  title: "Title",
  description: "",
  content: "Old content",
  type: "TEXT" as const,
  tagIds: [],
  isPrivate: false,
  requiresMediaUpload: false,
};
const newState = { ...state, content: "Yeni içerik 🎉" };

/** Stream events, splitting the bytes into chunks of the given size, then close or drop the connection. */
function mockStream(events: object[], { chunkSize = Infinity, drop = false } = {}) {
  const bytes = new TextEncoder().encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));
  let offset = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (offset < bytes.length) {
        controller.enqueue(bytes.slice(offset, offset + chunkSize));
        offset += chunkSize;
      } else if (drop) {
        controller.error(new Error("Connection lost"));
      } else {
        controller.close();
      }
    },
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body)));
}

describe("PromptBuilder", () => {
  const onStateChange = vi.fn();

  beforeEach(() => {
    onStateChange.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function send() {
    render(
      <PromptBuilder availableTags={[]} availableCategories={[]} currentState={state} onStateChange={onStateChange} />
    );
    await userEvent.type(screen.getByPlaceholderText("inputPlaceholder"), "Edit it{Enter}");
    await waitFor(() => expect(screen.queryByText("thinking")).not.toBeInTheDocument());
  }

  it("shows a warning and applies completed changes when the output limit is hit", async () => {
    mockStream([{ type: "warning", code: "output_limit" }, { type: "state", state: newState }, { type: "done" }]);
    await send();

    expect(await screen.findByRole("alert")).toHaveTextContent("outputLimitWarning");
    expect(onStateChange).toHaveBeenCalledWith(newState);
  });

  it("shows an error and applies completed changes when the request fails midway", async () => {
    mockStream([{ type: "state", state: newState }, { type: "error", error: "Failed to process request" }]);
    await send();

    expect(await screen.findByRole("alert")).toHaveTextContent("errorMessage");
    expect(onStateChange).toHaveBeenCalledWith(newState);
  });

  it("applies state from events split across reads", async () => {
    mockStream([{ type: "text", content: "Done" }, { type: "state", state: newState }, { type: "done" }], { chunkSize: 7 });
    await send();

    expect(await screen.findByText("Done")).toBeInTheDocument();
    expect(onStateChange).toHaveBeenCalledWith(newState);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps a completed response when the connection drops after it", async () => {
    mockStream([{ type: "text", content: "Done" }, { type: "state", state: newState }, { type: "done" }], { drop: true });
    await send();

    expect(await screen.findByText("Done")).toBeInTheDocument();
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(newState);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps partial text and shows an error when the connection drops midway", async () => {
    mockStream([{ type: "text", content: "Partial" }], { drop: true });
    await send();

    expect(await screen.findByText("Partial")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("errorMessage");
  });

  it("applies a completed tool call when the connection drops before the final state", async () => {
    const toolCall = {
      id: "call_0",
      name: "set_content",
      arguments: "{}",
      result: { success: true, data: { content: newState.content } },
    };
    mockStream([{ type: "tool_call", toolCall, state: newState }], { drop: true });
    await send();

    expect(await screen.findByText("Set Content:")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("errorMessage");
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(newState);
  });

  it("shows an error when the request is rejected", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 429 })));
    await send();

    expect(await screen.findByRole("alert")).toHaveTextContent("errorMessage");
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it("leaves turns without text out of the next request", async () => {
    mockStream([{ type: "warning", code: "output_limit" }, { type: "done" }]);
    await send();
    mockStream([{ type: "text", content: "Done" }, { type: "done" }]);
    await userEvent.type(screen.getByPlaceholderText("inputPlaceholder"), "Again{Enter}");
    await screen.findByText("Done");

    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.messages).toEqual([
      { role: "user", content: "Edit it" },
      { role: "user", content: "Again" },
    ]);
  });
});
