import { describe, expect, it } from "vitest";
import { buildUrl } from "@/lib/run-platforms";

// Goose reads the config as base64 of UTF-8 JSON and rejects the link otherwise
function decodeGooseConfig(url: string) {
  const config = url.slice("goose://recipe?config=".length);
  const bytes = Uint8Array.from(atob(config), (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

describe("buildUrl for Goose", () => {
  it.each([
    ["plain ASCII", "Act as a Linux terminal.\nReply only with the output."],
    ["punctuation and emoji", "Act as an editor — fix “typos” → explain them ✅"],
    ["accented letters", "Écris une critique du café à Orléans"],
    ["non-Latin scripts", "請扮演翻譯。Переведи текст. ترجم النص"],
  ])("keeps the title, description and prompt with %s", (_name, text) => {
    const recipe = decodeGooseConfig(buildUrl("goose", "goose://recipe", text, `Title: ${text}`, `About: ${text}`));

    expect(recipe).toMatchObject({ prompt: text, title: `Title: ${text}`, description: `About: ${text}` });
  });
});
