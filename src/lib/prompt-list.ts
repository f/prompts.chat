import type { Prisma, PromptType } from "@prisma/client";
import { trendingWhere } from "@/lib/trending";

/**
 * Bots and classifiers have their own listings at /bots and /classifiers, so
 * general prompt listings leave them out. Spread into a where clause.
 */
export const NON_BOT_PROMPTS = { type: { notIn: ["BOT", "CLASSIFIER"] } } satisfies Prisma.PromptWhereInput;

/**
 * The type condition for a general prompt listing: the requested type when one
 * is given (including BOT), otherwise every type except BOT and CLASSIFIER
 */
export function promptListTypeWhere(type?: string | null): Pick<Prisma.PromptWhereInput, "type"> {
  return type ? { type: type as PromptType } : NON_BOT_PROMPTS;
}

/**
 * Public, non-bot prompts that are currently trending, matching what
 * /prompts?trending=1 lists without a type filter
 */
export function trendingPromptListWhere(now?: number) {
  return {
    isPrivate: false,
    isUnlisted: false,
    deletedAt: null,
    ...NON_BOT_PROMPTS,
    ...trendingWhere(now),
  } satisfies Prisma.PromptWhereInput;
}

/** The web form saves structured prompts as TEXT with a format. Older MCP clients used STRUCTURED. */
export function promptSearchTypeWhere(type?: PromptType): Prisma.PromptWhereInput {
  if (type === "STRUCTURED") {
    return { OR: [{ type: "STRUCTURED" }, { type: "TEXT", structuredFormat: { not: null } }] };
  }
  return promptListTypeWhere(type);
}
