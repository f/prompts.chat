import { IRONBEE_STORY, IronbeeWidgetCard, type IronbeeStory } from "@/components/widgets/ironbee-widget-card";
import { IRONBEE_CARD, ironbeeUrl, type IronbeeCard } from "./ironbee-links";
import type { WidgetContext, WidgetPlacement, WidgetPrompt, WidgetPlugin } from "./types";

type Filters = WidgetContext["filters"];

/** A category's card, on /prompts?category=… and on its landing page /categories/… */
const CATEGORY_PLACEMENTS: readonly WidgetPlacement[] = ["prompts", "categories"];
/** The overview card, on /prompts with no category chosen ("All") */
const ALL_PLACEMENTS: readonly WidgetPlacement[] = ["prompts"];

const inCategory = (slug: string) => (filters: Filters) => filters?.categorySlug === slug;
/** No category, search or tag chosen, as for the site's other unfiltered cards */
const inAll = (filters: Filters) => !filters?.category && !filters?.categorySlug && !filters?.q && !filters?.tag;

/** The third card, the grid's top right, wherever `isFor` says */
function ironbeeCard(
  id: string,
  placements: readonly WidgetPlacement[],
  isFor: (filters: Filters) => boolean,
  story: IronbeeStory,
  card: IronbeeCard
) {
  const url = ironbeeUrl(card);
  return {
    content: "",
    type: "TEXT",
    sponsor: {
      name: "IronBee",
      logo: "/sponsors/ironbee.svg",
      logoDark: "/sponsors/ironbee-dark.svg",
      url,
    },
    actionUrl: url,
    actionLabel: "Try IronBee",
    placements,
    positioning: {
      position: 2,
      mode: "once",
    },
    shouldInject: ({ filters }: WidgetContext) => {
      if (filters?.type === "SKILL" || filters?.type === "TASTE") {
        return false;
      }
      return isFor(filters);
    },
    render: (instanceIndex: number) => (
      <IronbeeWidgetCard widgetId={instanceIndex > 0 ? `${id}-${instanceIndex}` : id} story={story} />
    ),
  } satisfies Partial<WidgetPrompt>;
}

const VERIFICATION_ID = "ironbee-pr-verification";
const CODE_REVIEW_ID = "ironbee-code-review";
const OVERVIEW_ID = "ironbee-overview";

export const ironbeeWidget: WidgetPlugin = {
  id: "ironbee",
  name: "IronBee",
  prompts: [
    {
      id: VERIFICATION_ID,
      slug: "ironbee-pull-request-verification",
      title: "IronBee: every pull request tested in a real browser",
      description: "IronBee tests each pull request in a real browser and reviews its code, so bugs are caught before merge.",
      tags: ["Testing", "Code Review", "Web Development"],
      category: "Web Development",
      ...ironbeeCard(
        VERIFICATION_ID,
        CATEGORY_PLACEMENTS,
        inCategory("web-development"),
        IRONBEE_STORY.VERIFICATION,
        IRONBEE_CARD.VERIFICATION
      ),
    },
    {
      id: CODE_REVIEW_ID,
      slug: "ironbee-code-review",
      title: "IronBee: code review on every pull request",
      description: "IronBee reviews each pull request line by line, says when a bug would show up, and suggests the fix.",
      tags: ["Code Review", "Vibe Coding"],
      category: "Vibe Coding",
      ...ironbeeCard(
        CODE_REVIEW_ID,
        CATEGORY_PLACEMENTS,
        inCategory("vibe"),
        IRONBEE_STORY.CODE_REVIEW,
        IRONBEE_CARD.CODE_REVIEW
      ),
    },
    {
      id: OVERVIEW_ID,
      slug: "ironbee",
      title: "IronBee: code review, verification, code wiki and code security",
      description: "IronBee reviews and tests your pull requests, keeps a wiki of your code, and scans it for security issues.",
      tags: ["Code Review", "Testing", "Security"],
      category: "Development",
      ...ironbeeCard(OVERVIEW_ID, ALL_PLACEMENTS, inAll, IRONBEE_STORY.OVERVIEW, IRONBEE_CARD.OVERVIEW),
    },
  ],
};
