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

/** Stream events, splitting the bytes into chunks of the given size. */
function mockStream(events: object[], chunkSize = Infinity) {
  const bytes = new TextEncoder().encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));
  const body = new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) controller.enqueue(bytes.slice(i, i + chunkSize));
      controller.close();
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
    mockStream([{ type: "text", content: "Done" }, { type: "state", state: newState }, { type: "done" }], 7);
    await send();

    expect(await screen.findByText("Done")).toBeInTheDocument();
    expect(onStateChange).toHaveBeenCalledWith(newState);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
