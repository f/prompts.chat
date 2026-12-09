const IRONBEE_HOME = "https://ironbee.ai/";

const UTM = {
  utm_source: "prompts.chat",
  utm_medium: "sponsored_card",
  utm_campaign: "prompts_chat_widget",
} as const;

/** Which of IronBee's two cards a visit came from, sent as utm_content */
export const IRONBEE_CARD = { VERIFICATION: "verification", CODE_REVIEW: "code_review" } as const;
export type IronbeeCard = (typeof IRONBEE_CARD)[keyof typeof IRONBEE_CARD];

/** IronBee's home page, tagged with the site, the campaign and the card the visit came from */
export function ironbeeUrl(card: IronbeeCard): string {
  const url = new URL(IRONBEE_HOME);
  for (const [key, value] of Object.entries({ ...UTM, utm_content: card })) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}
