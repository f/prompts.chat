import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { executeToolCall, type PromptBuilderState } from "@/lib/ai/prompt-builder-tools";
import { db } from "@/lib/db";

vi.mock("@/lib/config", () => ({ getConfig: async () => ({ features: { aiSearch: true } }) }));
vi.mock("openai", () => ({
  default: class {
    embeddings = { create: async () => ({ data: [{ embedding: [1, 0] }] }) };
  },
}));

beforeAll(async () => {
  const author = await db.user.create({
    data: { username: "builder-search", email: "builder-search@example.test" },
  });
  const common = { authorId: author.id, content: "{}", createdAt: new Date("2025-01-01") };
  await db.prompt.createMany({
    data: [
      { ...common, title: "Recipe", type: "TEXT", structuredFormat: "JSON", embedding: [0.8, 0.6] },
      { ...common, title: "Legacy", type: "STRUCTURED", structuredFormat: "YAML" },
      { ...common, title: "Plain", type: "TEXT", embedding: [1, 0] },
      { ...common, title: "Routing bot", type: "BOT" },
      { ...common, title: "Routing classifier", type: "CLASSIFIER" },
      {
        ...common, title: "Archived", type: "TEXT", structuredFormat: "JSON", isUnlisted: true,
        createdAt: new Date("2025-01-02"), embedding: [0.9, 0.1],
      },
    ],
  });
  return async () => {
    await db.user.delete({ where: { id: author.id } });
  };
});

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function search(query: string, structuredFormat?: "JSON" | "YAML") {
  const state: PromptBuilderState = {
    title: "",
    description: "",
    content: "",
    type: "TEXT",
    tagIds: [],
    isPrivate: false,
    requiresMediaUpload: false,
  };
  const args = structuredFormat ? { query, promptType: "STRUCTURED", structuredFormat, limit: 1 } : { query };
  const { result } = await executeToolCall("search_prompts", args, state, [], []);
  expect(result.success).toBe(true);
  return result.data;
}

it("matches structured prompts saved by both the web form and older clients", async () => {
  expect(await search("Recipe", "JSON")).toMatchObject({ prompts: [{ title: "Recipe", source: "text" }] });
  expect(await search("Legacy", "YAML")).toMatchObject({ prompts: [{ title: "Legacy", source: "text" }] });
});

it("keeps the requested format when falling back to examples", async () => {
  expect(await search("no match", "JSON")).toMatchObject({ prompts: [{ title: "Recipe", source: "random" }] });
  expect(await search("no match", "YAML")).toMatchObject({ prompts: [{ title: "Legacy", source: "random" }] });
});

it("skips an unlisted match even when it is the newest example in the requested format", async () => {
  expect(await search("Archived", "JSON")).toMatchObject({ prompts: [{ title: "Recipe", source: "random" }] });
});

it("excludes bots and classifiers from both keyword matches and fallback examples", async () => {
  // Only the bot and classifier match the keyword, so the builder should fall back.
  expect(await search("Routing")).toMatchObject({
    searchType: "random_examples",
    prompts: expect.not.arrayContaining([expect.objectContaining({ type: expect.stringMatching(/^(BOT|CLASSIFIER)$/) })]),
  });
});

it("filters before a higher-scoring plain prompt can take the only semantic result", async () => {
  vi.stubEnv("OPENAI_API_KEY", "mock");
  expect(await search("ingredients", "JSON")).toMatchObject({ prompts: [{ title: "Recipe", source: "semantic" }] });
});
