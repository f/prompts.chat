import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import type { ReactNode } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { IronbeeWidgetCard } from "@/components/widgets/ironbee-widget-card";
import { IRONBEE_CARD, IRONBEE_WIKI_LINK, ironbeeCodeWikiUrl, ironbeeUrl } from "@/lib/plugins/widgets/ironbee-links";

const VERIFICATION_URL =
  "https://ironbee.ai/?utm_source=prompts.chat&utm_medium=sponsored_card&utm_campaign=prompts_chat_widget&utm_content=verification";
const CODE_REVIEW_URL =
  "https://ironbee.ai/?utm_source=prompts.chat&utm_medium=sponsored_card&utm_campaign=prompts_chat_widget&utm_content=code_review";

vi.mock("next-intl", async () => await vi.importActual("next-intl"));

vi.mock("next/image", () => ({
  default: (props: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} className={props.className} />
  ),
}));

vi.mock("@/lib/analytics", () => ({
  analyticsWidget: { click: vi.fn(), action: vi.fn(), copy: vi.fn(), view: vi.fn() },
}));

import { analyticsWidget } from "@/lib/analytics";

function withIntl(children: ReactNode) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      {children}
    </NextIntlClientProvider>
  );
}

describe("IronbeeWidgetCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the IronBee logos and copy", () => {
    render(withIntl(<IronbeeWidgetCard widgetId="ironbee-pr-verification" story="verification" />));
    const card = screen.getByTestId("ironbee-widget");
    expect(within(card).getByText(en.widgets.ironbee.verification.label)).toBeInTheDocument();
    expect(within(card).getByText(en.widgets.ironbee.verification.description)).toBeInTheDocument();
    expect(within(card).getByText(en.widgets.ironbee.verification.features.realBrowser)).toBeInTheDocument();
    expect(within(card).getByText(en.widgets.ironbee.verification.features.codeReview)).toBeInTheDocument();
    expect(within(card).getByText(en.widgets.ironbee.verification.features.everyPullRequest)).toBeInTheDocument();
    const logos = Array.from(card.querySelectorAll("img[alt=IronBee]")).map((img) => img.getAttribute("src"));
    expect(logos).toEqual(["/sponsors/ironbee.svg", "/sponsors/ironbee-dark.svg"]);
  });

  it.each([
    ["verification", "verification", 6, 2],
    ["codeReview", "code-review", 7, 3],
  ] as const)("shows the %s shots from public/ in turn, the key one kept for less motion", (story, folder, count, keyShot) => {
    render(withIntl(<IronbeeWidgetCard widgetId="w" story={story} />));
    const shots = Array.from(screen.getByTestId("ironbee-widget").querySelectorAll<HTMLElement>("[data-shot]"));
    expect(shots).toHaveLength(count);
    for (const shot of shots) {
      for (const img of shot.querySelectorAll("img")) {
        const src = img.getAttribute("src")!;
        expect(src.startsWith(`/sponsors/ironbee/${folder}/`)).toBe(true);
        expect(fs.existsSync(path.join(process.cwd(), "public", src))).toBe(true);
      }
    }
    expect(shots.filter((shot) => shot.dataset.key === "true").map((shot) => Number(shot.dataset.shot))).toEqual([keyShot]);
    const delays = shots.map((shot) => parseFloat(shot.style.animationDelay));
    expect(new Set(delays).size).toBe(shots.length);
  });

  it.each([
    ["verification", "verification"],
    ["codeReview", "code-review"],
  ] as const)("shows the %s shots' dark-theme copies in dark mode", (story, folder) => {
    render(withIntl(<IronbeeWidgetCard widgetId="w" story={story} />));
    for (const shot of screen.getByTestId("ironbee-widget").querySelectorAll("[data-shot]")) {
      const [light, dark] = Array.from(shot.querySelectorAll("img"));
      expect(light.className).toContain("dark:hidden");
      expect(dark.getAttribute("src")).toBe(light.getAttribute("src")!.replace(`/${folder}/`, `/${folder}/dark/`));
      expect(dark.className).toContain("dark:block");
    }
  });

  it("tells the code review story in Vibe Coding's card", () => {
    render(withIntl(<IronbeeWidgetCard widgetId="ironbee-code-review" story="codeReview" />));
    const card = screen.getByTestId("ironbee-widget");
    const copy = en.widgets.ironbee.codeReview;
    for (const text of [copy.label, copy.description, ...Object.values(copy.features)]) {
      expect(within(card).getByText(text)).toBeInTheDocument();
    }
    expect(within(card).getByText("Code Review")).toBeInTheDocument();
    expect(within(card).queryByText(en.widgets.ironbee.verification.label)).not.toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveAttribute("href", CODE_REVIEW_URL);
    }
  });

  it("shows IronBee's four products on the overview card's screen, one slide each, the first kept for less motion", () => {
    render(withIntl(<IronbeeWidgetCard widgetId="ironbee-overview" story="overview" />));
    const card = screen.getByTestId("ironbee-widget");
    const copy = en.widgets.ironbee.overview;
    for (const text of [copy.label, copy.description, ...Object.values(copy.products)]) {
      expect(within(card).getByText(text)).toBeInTheDocument();
    }
    expect(card.querySelectorAll("[data-shot]")).toHaveLength(0);
    const slides = Array.from(card.querySelectorAll<HTMLElement>("[data-product]"));
    expect(slides.map((slide) => slide.dataset.product)).toEqual(Object.keys(copy.products));
    expect(slides.filter((slide) => slide.dataset.key === "true").map((slide) => slide.dataset.product)).toEqual(["codeReview"]);
    const delays = slides.map((slide) => slide.style.getPropertyValue("--ib-delay"));
    expect(new Set(delays).size).toBe(slides.length);
    for (const link of screen.getAllByRole("link")) {
      expect(new URL(link.getAttribute("href")!).searchParams.get("utm_content")).toBe("all_categories");
    }
  });

  it("links every way in to ironbee.ai in a new tab and tracks clicks with the widget id", () => {
    render(withIntl(<IronbeeWidgetCard widgetId="ironbee-pr-verification-1" story="verification" />));
    expect(screen.queryByText("Code Review")).not.toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link).toHaveAttribute("href", VERIFICATION_URL);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    fireEvent.click(screen.getByRole("link", { name: `IronBee: ${en.widgets.ironbee.verification.videoLabel}` }));
    expect(analyticsWidget.click).toHaveBeenCalledWith("ironbee-pr-verification-1", "IronBee");
    fireEvent.click(screen.getByRole("link", { name: new RegExp(en.widgets.ironbee.cta) }));
    expect(analyticsWidget.action).toHaveBeenCalledWith("ironbee-pr-verification-1", "Try IronBee", VERIFICATION_URL);
  });

  it("tags each card's link with the site, the campaign and which card it is", () => {
    expect(ironbeeUrl(IRONBEE_CARD.VERIFICATION)).toBe(VERIFICATION_URL);
    expect(ironbeeUrl(IRONBEE_CARD.CODE_REVIEW)).toBe(CODE_REVIEW_URL);
  });

  it("sends Code Wiki links to the repository's public wiki, tagged with where on the site they sit", () => {
    for (const link of Object.values(IRONBEE_WIKI_LINK)) {
      const { origin, pathname, searchParams } = new URL(ironbeeCodeWikiUrl(link));
      expect(origin + pathname).toBe("https://console.ironbee.ai/share/code-wiki/e86a0383-d1e9-420d-8e8c-9a381618296e");
      expect(searchParams.get("utm_source")).toBe("prompts.chat");
      expect(searchParams.get("utm_content")).toBe(link);
    }
  });
});
