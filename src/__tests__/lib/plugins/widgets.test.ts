import { describe, it, expect } from "vitest";
import {
  DEFAULT_WIDGET_PLACEMENTS,
  getWidgetPlugin,
  getWidgetPrompts,
  getWidgetPromptsForPlacement,
  injectWidgets,
  isWidget,
  widgetHasPlacement,
  type InjectedWidget,
  type WidgetPrompt,
} from "@/lib/plugins/widgets";

const items = (count: number, start = 0) => Array.from({ length: count }, (_, i) => ({ id: `item-${start + i}` }));
const widgetIds = (list: unknown[]) => list.filter(isWidget).map((item) => (item as InjectedWidget).id);
const widgetSlots = (list: unknown[], id: string) =>
  list.flatMap((item, index) => (isWidget(item) && item.id.startsWith(id) ? [index] : []));

describe("widget placements", () => {
  it("defaults widgets without placements to the prompts feed", () => {
    expect(DEFAULT_WIDGET_PLACEMENTS).toEqual(["prompts"]);
    const widget = { id: "x", placements: undefined } as unknown as WidgetPrompt;
    expect(widgetHasPlacement(widget, "prompts")).toBe(true);
    expect(widgetHasPlacement(widget, "bots")).toBe(false);
    expect(widgetHasPlacement(widget, "teams")).toBe(false);
    expect(widgetHasPlacement(widget, "categories")).toBe(false);
  });

  it("keeps the existing widgets on prompts only", () => {
    for (const id of ["coderabbit", "book", "textream", "commandcode"]) {
      const plugin = getWidgetPlugin(id)!;
      for (const widget of plugin.prompts) {
        expect(widgetHasPlacement(widget, "prompts")).toBe(true);
        expect(widgetHasPlacement(widget, "bots")).toBe(false);
        expect(widgetHasPlacement(widget, "teams")).toBe(false);
        expect(widgetHasPlacement(widget, "categories")).toBe(false);
      }
    }
  });

  it("returns only the widgets declared for a surface", () => {
    const bots = getWidgetPromptsForPlacement("bots").map((widget) => widget.id);
    const prompts = getWidgetPromptsForPlacement("prompts").map((widget) => widget.id);
    const categories = getWidgetPromptsForPlacement("categories").map((widget) => widget.id);
    expect(bots).toEqual(["spacefast-bots-publish"]);
    expect(prompts).not.toContain("spacefast-bots-publish");
    expect(prompts).toEqual(
      getWidgetPrompts()
        .filter((widget) => !widget.placements || widget.placements.includes("prompts"))
        .map((widget) => widget.id)
    );
    expect(categories).toEqual(["ironbee-pr-verification", "ironbee-code-review", "soundboost-music-video"]);
  });
});

describe("injectWidgets", () => {
  it("leaves the prompts feed unchanged when no placement is given", () => {
    const result = injectWidgets(items(100));
    expect(widgetIds(result)).not.toContain("spacefast-bots-publish");
    // CodeRabbit: position 2, every 50, max 3; the last one appends after the 100th item
    expect(widgetSlots(result, "coderabbit-code-review")).toHaveLength(3);
    expect(result.length).toBeGreaterThan(100);
    expect(injectWidgets(items(100), { placement: "prompts" })).toEqual(result);
  });

  it("injects only bots widgets on the bots surface", () => {
    const result = injectWidgets(items(24), { placement: "bots" });
    expect(widgetIds(result)).toEqual(["spacefast-bots-publish"]);
    expect(result).toHaveLength(25);
    // Position 4: before the fifth bot
    expect(widgetSlots(result, "spacefast-bots-publish")).toEqual([4]);
  });

  it("injects on the teams surface", () => {
    const result = injectWidgets(items(10), { placement: "teams" });
    expect(widgetIds(result)).toEqual(["spacefast-bots-publish"]);
  });

  it("asks shouldInject with the placement and filters", () => {
    expect(widgetIds(injectWidgets(items(24), { placement: "bots", filters: { category: "dev" } }))).toEqual([]);
    expect(widgetIds(injectWidgets(items(24), { placement: "bots", filters: { q: "dashboard" } }))).toEqual(["spacefast-bots-publish"]);
    expect(widgetIds(injectWidgets(items(24), { placement: "bots", filters: { q: "email" } }))).toEqual([]);
  });

  it("skips listings that are shorter than the widget's position", () => {
    expect(widgetIds(injectWidgets(items(3), { placement: "bots" }))).toEqual([]);
    expect(injectWidgets([], { placement: "bots" })).toEqual([]);
  });

  describe("paginated listings", () => {
    // Spacefast: position 4, every 48, max 3 => listing positions 4, 52, 100
    const page = (number: number, total: number, perPage = 24) => {
      const offset = (number - 1) * perPage;
      return injectWidgets(items(Math.min(perPage, total - offset), offset), { placement: "bots", offset }, { totalItems: total });
    };

    it("counts positions across pages instead of restarting on each page", () => {
      const total = 200;
      expect(widgetSlots(page(1, total), "spacefast")).toEqual([4]);
      expect(widgetSlots(page(2, total), "spacefast")).toEqual([]);
      expect(widgetSlots(page(3, total), "spacefast")).toEqual([52 - 48]);
      expect(widgetSlots(page(5, total), "spacefast")).toEqual([100 - 96]);
      expect(widgetSlots(page(7, total), "spacefast")).toEqual([]);
    });

    it("keeps instance ids unique across pages", () => {
      const total = 200;
      expect(widgetIds(page(1, total))).toEqual(["spacefast-bots-publish"]);
      expect(widgetIds(page(3, total))).toEqual(["spacefast-bots-publish-1"]);
      expect(widgetIds(page(5, total))).toEqual(["spacefast-bots-publish-2"]);
      expect((page(3, total).find(isWidget) as InjectedWidget).instanceIndex).toBe(1);
    });

    it("leaves a position at a page boundary to the next page", () => {
      // Position 52 is the first item of page 2 with 52 per page; position 100 follows 48 items later
      expect(widgetSlots(page(1, 200, 52), "spacefast")).toEqual([4]);
      expect(widgetSlots(page(2, 200, 52), "spacefast")).toEqual([0, 49]);
    });

    it("appends a widget positioned right after the last item of the listing", () => {
      expect(widgetSlots(page(1, 4), "spacefast")).toEqual([4]);
    });
  });
});

describe("SoundBoost widget", () => {
  const videoGeneration = { category: "cat-video", categorySlug: "video-generation" };

  it("takes the third card of the video generation category, once", () => {
    const result = injectWidgets(items(100), { filters: videoGeneration });
    expect(widgetSlots(result, "soundboost-music-video")).toEqual([2]);
    expect(widgetIds(result).filter((id) => id.startsWith("soundboost"))).toEqual(["soundboost-music-video"]);
  });

  it("stays off other categories, the unfiltered feed, skills and tastes", () => {
    expect(widgetIds(injectWidgets(items(24)))).not.toContain("soundboost-music-video");
    expect(widgetIds(injectWidgets(items(24), { filters: { category: "cat-image", categorySlug: "image-generation" } }))).not.toContain(
      "soundboost-music-video"
    );
    expect(widgetIds(injectWidgets(items(24), { filters: { ...videoGeneration, type: "SKILL" } }))).not.toContain("soundboost-music-video");
    expect(widgetIds(injectWidgets(items(24), { filters: { ...videoGeneration, type: "TASTE" } }))).not.toContain("soundboost-music-video");
  });

  it("shows on the prompts feed and category pages, not on bots or teams", () => {
    const widget = getWidgetPlugin("soundboost")!.prompts[0];
    expect(widgetHasPlacement(widget, "prompts")).toBe(true);
    expect(widgetHasPlacement(widget, "categories")).toBe(true);
    expect(widgetHasPlacement(widget, "bots")).toBe(false);
    expect(widgetHasPlacement(widget, "teams")).toBe(false);
  });

  describe("on the /categories/video-generation landing page", () => {
    // Category pages list 30 prompts per page
    const categoryPage = (number: number, total: number, filters: Record<string, string>) => {
      const offset = (number - 1) * 30;
      return injectWidgets(
        items(Math.min(30, total - offset), offset),
        { placement: "categories", filters, page: number, offset },
        { totalItems: total }
      );
    };

    it("is the only widget, the third card of the first page", () => {
      const result = categoryPage(1, 200, videoGeneration);
      expect(widgetIds(result)).toEqual(["soundboost-music-video"]);
      expect(widgetSlots(result, "soundboost-music-video")).toEqual([2]);
    });

    it("stays off later pages and other categories", () => {
      expect(widgetIds(categoryPage(2, 200, videoGeneration))).toEqual([]);
      expect(widgetIds(categoryPage(1, 200, { category: "cat-image", categorySlug: "image-generation" }))).toEqual([]);
    });
  });
});

describe("IronBee widgets", () => {
  const webDevelopment = { category: "cat-web", categorySlug: "web-development" };
  const vibeCoding = { category: "cat-vibe", categorySlug: "vibe" };
  const verificationId = "ironbee-pr-verification";
  const codeReviewId = "ironbee-code-review";
  const overviewId = "ironbee-overview";
  const coding = { category: "cat-coding", categorySlug: "coding" };
  const ironbeeIds = (list: unknown[]) => widgetIds(list).filter((id) => id.startsWith("ironbee"));

  it("puts the verification card third in web development, once", () => {
    const result = injectWidgets(items(100), { filters: webDevelopment });
    expect(widgetSlots(result, verificationId)).toEqual([2]);
    expect(ironbeeIds(result)).toEqual([verificationId]);
  });

  it("puts the code review card third in vibe coding, once, with CodeRabbit's card right after it", () => {
    const result = injectWidgets(items(100), { filters: vibeCoding });
    expect(widgetSlots(result, codeReviewId)).toEqual([2]);
    expect(widgetSlots(result, "coderabbit-code-review")[0]).toBe(3);
    expect(ironbeeIds(result)).toEqual([codeReviewId]);
  });

  it("puts the overview card third, the grid's top right, in the All view only (no category, search or tag), once, with CodeRabbit's card after it", () => {
    const result = injectWidgets(items(100));
    expect(widgetSlots(result, overviewId)).toEqual([2]);
    expect(ironbeeIds(result)).toEqual([overviewId]);
    expect(widgetSlots(result, "coderabbit-code-review")[0]).toBe(3);
    for (const filters of [coding, { category: "cat-marketing", categorySlug: "marketing" }, { q: "code" }, { tag: "react" }]) {
      expect(ironbeeIds(injectWidgets(items(100), { filters }))).toEqual([]);
    }
  });

  it("stays off skills and tastes", () => {
    expect(ironbeeIds(injectWidgets(items(24), { filters: { type: "SKILL" } }))).toEqual([]);
    expect(ironbeeIds(injectWidgets(items(24), { filters: { ...webDevelopment, type: "SKILL" } }))).toEqual([]);
    expect(ironbeeIds(injectWidgets(items(24), { filters: { ...vibeCoding, type: "TASTE" } }))).toEqual([]);
  });

  it("shows on the prompts feed, the category cards also on their landing pages, none on bots or teams", () => {
    for (const widget of getWidgetPlugin("ironbee")!.prompts) {
      expect(widgetHasPlacement(widget, "prompts")).toBe(true);
      expect(widgetHasPlacement(widget, "categories")).toBe(widget.id !== overviewId);
      expect(widgetHasPlacement(widget, "bots")).toBe(false);
      expect(widgetHasPlacement(widget, "teams")).toBe(false);
    }
  });

  it("sends each card's visits to ironbee.ai tagged with that card", () => {
    const urls = Object.fromEntries(
      getWidgetPlugin("ironbee")!.prompts.map((widget) => [widget.id, [widget.actionUrl, widget.sponsor?.url]])
    );
    for (const [id, card] of [[verificationId, "verification"], [codeReviewId, "code_review"], [overviewId, "all_categories"]]) {
      for (const url of urls[id]) {
        const { origin, searchParams } = new URL(url!);
        expect(origin).toBe("https://ironbee.ai");
        expect(searchParams.get("utm_source")).toBe("prompts.chat");
        expect(searchParams.get("utm_content")).toBe(card);
      }
    }
  });

  it("is the only widget on the first page of each category's landing page, and stays off the second", () => {
    for (const [filters, id] of [[webDevelopment, verificationId], [vibeCoding, codeReviewId]] as const) {
      const firstPage = injectWidgets(items(30), { placement: "categories", filters, page: 1, offset: 0 }, { totalItems: 200 });
      expect(widgetIds(firstPage)).toEqual([id]);
      expect(widgetSlots(firstPage, id)).toEqual([2]);
      const secondPage = injectWidgets(items(30, 30), { placement: "categories", filters, page: 2, offset: 30 }, { totalItems: 200 });
      expect(widgetIds(secondPage)).toEqual([]);
    }
  });
});
