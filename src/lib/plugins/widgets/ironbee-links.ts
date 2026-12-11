const IRONBEE_HOME = "https://ironbee.ai/";
/** The public IronBee Code Wiki of f/prompts.chat, opened with no account */
const IRONBEE_CODE_WIKI = "https://console.ironbee.ai/share/code-wiki/e86a0383-d1e9-420d-8e8c-9a381618296e";

const UTM_SOURCE = "prompts.chat";

/** Which IronBee card a visit came from, sent as utm_content */
export const IRONBEE_CARD = { VERIFICATION: "verification", CODE_REVIEW: "code_review", OVERVIEW: "all_categories" } as const;
export type IronbeeCard = (typeof IRONBEE_CARD)[keyof typeof IRONBEE_CARD];

/** Where on the site a Code Wiki link was clicked, sent as utm_content */
export const IRONBEE_WIKI_LINK = {
  FOOTER: "footer",
  SIDEBAR: "sidebar",
  SELF_HOSTING_DOCS: "self_hosting_docs",
} as const;
export type IronbeeWikiLink = (typeof IRONBEE_WIKI_LINK)[keyof typeof IRONBEE_WIKI_LINK];

function tagged(address: string, tags: Record<string, string>): string {
  const url = new URL(address);
  for (const [key, value] of Object.entries({ utm_source: UTM_SOURCE, ...tags })) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

/** IronBee's home page, tagged with the site, the campaign and the card the visit came from */
export function ironbeeUrl(card: IronbeeCard): string {
  return tagged(IRONBEE_HOME, { utm_medium: "sponsored_card", utm_campaign: "prompts_chat_widget", utm_content: card });
}

/** This repository's IronBee Code Wiki, tagged with the place on the site the visit came from */
export function ironbeeCodeWikiUrl(link: IronbeeWikiLink): string {
  return tagged(IRONBEE_CODE_WIKI, { utm_medium: "code_wiki_link", utm_campaign: "prompts_chat_code_wiki", utm_content: link });
}
