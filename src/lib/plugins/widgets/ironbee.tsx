import { IRONBEE_STORY, IronbeeWidgetCard, type IronbeeStory } from "@/components/widgets/ironbee-widget-card";
import { IRONBEE_CARD, ironbeeUrl, type IronbeeCard } from "./ironbee-links";
import type { WidgetContext, WidgetPrompt, WidgetPlugin } from "./types";

/** The third card of one category, on /prompts?category=… and on its landing page /categories/… */
function categoryCard(id: string, categorySlug: string, story: IronbeeStory, card: IronbeeCard) {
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
    placements: ["prompts", "categories"],
    positioning: {
      position: 2,
      mode: "once",
    },
    shouldInject: ({ filters }: WidgetContext) => {
      if (filters?.type === "SKILL" || filters?.type === "TASTE") {
        return false;
      }
      return filters?.categorySlug === categorySlug;
    },
    render: (instanceIndex: number) => (
      <IronbeeWidgetCard widgetId={instanceIndex > 0 ? `${id}-${instanceIndex}` : id} story={story} />
    ),
  } satisfies Partial<WidgetPrompt>;
}

const VERIFICATION_ID = "ironbee-pr-verification";
const CODE_REVIEW_ID = "ironbee-code-review";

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
      ...categoryCard(VERIFICATION_ID, "web-development", IRONBEE_STORY.VERIFICATION, IRONBEE_CARD.VERIFICATION),
    },
    {
      id: CODE_REVIEW_ID,
      slug: "ironbee-code-review",
      title: "IronBee: code review on every pull request",
      description: "IronBee reviews each pull request line by line, says when a bug would show up, and suggests the fix.",
      tags: ["Code Review", "Vibe Coding"],
      category: "Vibe Coding",
      ...categoryCard(CODE_REVIEW_ID, "vibe", IRONBEE_STORY.CODE_REVIEW, IRONBEE_CARD.CODE_REVIEW),
    },
  ],
};
