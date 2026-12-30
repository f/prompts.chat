import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({ Schoolbell: () => ({ className: "" }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => Object.assign((key: string) => key, { rich: (key: string) => key }),
  getLocale: async () => "en",
}));
vi.mock("@/lib/book/chapters", () => ({
  getChapterBySlug: () => ({
    title: "Test chapter",
    description: "Test description",
    part: "Introduction",
  }),
  getAdjacentChapters: () => ({ prev: null, next: null }),
  getAllChapters: () => [],
}));
vi.mock("@/lib/seo", () => ({
  absoluteUrl: (path: string) => `https://prompts.chat${path}`,
  NOINDEX_ROBOTS: {},
}));
vi.mock("@/components/book/continue-reading", () => ({ ContinueReadingButton: () => null }));
vi.mock("@/components/book/sidebar", () => ({ MobileTOCButton: () => null }));

import BookHomePage from "@/app/book/page";
import ChapterPage from "@/app/book/[slug]/page";

describe("book structured data", () => {
  it("declares the MIT license on the book home and chapter pages", async () => {
    const home = await BookHomePage();
    const chapter = await ChapterPage({ params: Promise.resolve({ slug: "test-chapter" }) });
    const bookSchema = JSON.parse(home.props.children[0].props.dangerouslySetInnerHTML.__html);
    const chapterSchema = chapter.props.children[0].props.data[0];

    expect(bookSchema.license).toBe("https://opensource.org/license/mit");
    expect(chapterSchema.license).toBe("https://opensource.org/license/mit");
  });
});
