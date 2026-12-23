import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TagPicker } from "@/components/prompts/tag-picker";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

const tags = [
  { id: "1", name: "Coding", slug: "coding", color: "#111111" },
  { id: "2", name: "Writing", slug: "writing", color: "#222222" },
];

function Harness({ onChange }: { onChange: (value: string[]) => void }) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <TagPicker
        tags={tags}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
      <button type="button">outside</button>
    </>
  );
}

const suggestion = (name: string) => screen.queryByRole("button", { name });

describe("TagPicker", () => {
  const onChange = vi.fn();

  beforeEach(() => {
    onChange.mockClear();
    render(<Harness onChange={onChange} />);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("selects a tag even when the mouse button is held for a while", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(screen.getByPlaceholderText("searchTags"));
    await user.pointer({ keys: "[MouseLeft>]", target: suggestion("Writing")! });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(suggestion("Writing")).toBeInTheDocument();

    await user.pointer({ keys: "[/MouseLeft]", target: suggestion("Writing")! });
    expect(onChange).toHaveBeenCalledWith(["2"]);
  });

  it("stays open when the list itself is pressed, as when dragging its scrollbar", async () => {
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("searchTags");
    await user.click(input);
    await user.pointer({ keys: "[MouseLeft]", target: suggestion("Coding")!.parentElement! });

    expect(input).toHaveFocus();
    expect(suggestion("Coding")).toBeInTheDocument();
  });

  it("closes the suggestions when focus leaves the input", async () => {
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("searchTags"));
    expect(suggestion("Coding")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "outside" }));
    expect(suggestion("Coding")).not.toBeInTheDocument();
  });

  it("closes the suggestions on Escape and reopens them on typing", async () => {
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("searchTags");
    await user.click(input);
    await user.keyboard("{Escape}");
    expect(suggestion("Coding")).not.toBeInTheDocument();

    await user.type(input, "cod");
    expect(suggestion("Coding")).toBeInTheDocument();
  });

  it("reopens the suggestions when the input is clicked after Escape", async () => {
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("searchTags");
    await user.click(input);
    await user.keyboard("{Escape}");
    expect(suggestion("Coding")).not.toBeInTheDocument();

    await user.click(input);
    expect(suggestion("Coding")).toBeInTheDocument();
  });

  it("picks the first match on Enter without submitting the form", async () => {
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("searchTags");
    await user.type(input, "wri");
    // fireEvent returns false when the default action (form submit) was prevented
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
    expect(onChange).toHaveBeenCalledWith(["2"]);
  });
});
