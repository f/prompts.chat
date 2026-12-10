"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, FileSearch, GitPullRequest, ListChecks, MonitorPlay, Wrench, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyticsWidget } from "@/lib/analytics";
import { IRONBEE_CARD, ironbeeUrl, type IronbeeCard } from "@/lib/plugins/widgets/ironbee-links";

/** Pill colors: IronBee's yellow, a bug's red, a fix's green, a browser's blue, a pull request's purple */
const PILL_COLOR = { YELLOW: "yellow", RED: "red", GREEN: "green", BLUE: "blue", PURPLE: "purple" } as const;
type PillColor = (typeof PILL_COLOR)[keyof typeof PILL_COLOR];
const PILL_CLASS: Record<PillColor, string> = {
  yellow: "bg-[#f5b400]/15 text-[#8a6200] dark:text-[#f5c542]",
  red: "bg-[#e5484d]/12 text-[#c62a2f] dark:text-[#ff8589]",
  green: "bg-[#2da44e]/12 text-[#1a7f37] dark:text-[#57d27a]",
  blue: "bg-[#0969da]/10 text-[#0969da] dark:text-[#6cb6ff]",
  purple: "bg-[#8250df]/12 text-[#8250df] dark:text-[#c297ff]",
};

export const IRONBEE_STORY = { VERIFICATION: "verification", CODE_REVIEW: "codeReview" } as const;
export type IronbeeStory = (typeof IRONBEE_STORY)[keyof typeof IRONBEE_STORY];

interface Story {
  /** Folder under public/sponsors/ironbee/, with a dark/ copy of each shot for dark mode */
  folder: string;
  /** Tags the visit so the two cards can be told apart */
  card: IronbeeCard;
  /** Product name written beside the logo, when the card is about one product */
  product?: string;
  shots: readonly string[];
  /** The shot that stays on screen when the visitor asked for less motion */
  keyShot: number;
  features: readonly { key: string; icon: LucideIcon; color: PillColor }[];
}

/** Both stories are IronBee's real run on prompts.chat pull request 26 */
const STORIES: Record<IronbeeStory, Story> = {
  // In the browser: creates a prompt, moves it to Writing, finds the edit form still on Coding; then the run in IronBee
  verification: {
    folder: "verification",
    card: IRONBEE_CARD.VERIFICATION,
    shots: ["create", "writing", "bug", "console", "console-steps", "console-finding"],
    keyShot: 2,
    features: [
      { key: "realBrowser", icon: MonitorPlay, color: PILL_COLOR.BLUE },
      { key: "codeReview", icon: FileSearch, color: PILL_COLOR.YELLOW },
      { key: "everyPullRequest", icon: GitPullRequest, color: PILL_COLOR.PURPLE },
    ],
  },
  // On GitHub: the pull request summary, the findings and their tree, the bug and why, the fix, and a sequence diagram from a finding
  codeReview: {
    folder: "code-review",
    card: IRONBEE_CARD.CODE_REVIEW,
    product: "Code Review",
    shots: [
      "pr-summary",
      "findings",
      "tree",
      "finding",
      "happens",
      "fix",
      "diagram",
    ],
    keyShot: 3,
    features: [
      { key: "lineByLine", icon: ListChecks, color: PILL_COLOR.YELLOW },
      { key: "whenItBreaks", icon: FileSearch, color: PILL_COLOR.RED },
      { key: "suggestedFix", icon: Wrench, color: PILL_COLOR.GREEN },
    ],
  },
};

/** Each shot stays long enough to read a line of it */
const SHOT_SECONDS = 2.4;
/** The card's width at each breakpoint, so the shots load at the size they show */
const SHOT_SIZES = "(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw";
/** One blink of the light beside the label */
const TALLY_SECONDS = 1.6;

interface IronbeeWidgetCardProps {
  widgetId: string;
  story: IronbeeStory;
}

export function IronbeeWidgetCard({ widgetId, story }: IronbeeWidgetCardProps) {
  const t = useTranslations("widgets");
  const { folder, card, product, shots, keyShot, features } = STORIES[story];
  const url = ironbeeUrl(card);
  const loopSeconds = SHOT_SECONDS * shots.length;
  const shotShare = 100 / shots.length;
  const handleScreenClick = () => analyticsWidget.click(widgetId, "IronBee");
  const handleActionClick = () => analyticsWidget.action(widgetId, "Try IronBee", url);

  return (
    <div
      data-testid="ironbee-widget"
      className="group border rounded-[var(--radius)] overflow-hidden hover:border-foreground/20 transition-colors flex flex-col"
      style={{ "--ib-loop": `${loopSeconds}s` } as CSSProperties}
    >
      <style>{`
        @keyframes ibShot {
          0% { opacity: 1; transform: scale(1); }
          ${shotShare.toFixed(3)}% { opacity: 1; transform: scale(1.06); }
          ${(shotShare + 0.001).toFixed(3)}%, 100% { opacity: 0; transform: scale(1.06); }
        }
        @keyframes ibTally {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }
        .ib-shot { opacity: 0; transform-origin: 30% 20%; animation: ibShot var(--ib-loop) linear infinite; }
        .ib-tally { animation: ibTally ${TALLY_SECONDS}s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ib-shot, .ib-tally { animation: none; }
          .ib-shot[data-key="true"] { opacity: 1; }
        }
      `}</style>

      {/* Screen: shots of the real run, one after another */}
      <Link
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleScreenClick}
        aria-label={`IronBee: ${t(`ironbee.${story}.videoLabel`)}`}
        className="relative block aspect-video overflow-hidden bg-muted"
      >
        {shots.map((name, index) => (
          <div
            key={name}
            data-shot={index}
            data-key={index === keyShot}
            aria-hidden="true"
            className="ib-shot absolute inset-0"
            style={{ animationDelay: `${-((shots.length - index) % shots.length) * SHOT_SECONDS}s` }}
          >
            <Image
              src={`/sponsors/ironbee/${folder}/${name}.jpg`}
              alt=""
              fill
              sizes={SHOT_SIZES}
              className="object-cover object-top dark:hidden"
            />
            <Image
              src={`/sponsors/ironbee/${folder}/dark/${name}.jpg`}
              alt=""
              fill
              sizes={SHOT_SIZES}
              className="object-cover object-top hidden dark:block"
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-background from-[8%] via-background/30 to-transparent pointer-events-none" />

      </Link>

      <div className="w-full text-center px-5 pb-5 pt-3">
        <div className="flex items-center justify-center gap-2 mb-2.5">
          <span className="ib-tally h-1.5 w-1.5 rounded-full bg-[#f5b400]" />
          <span className="text-xs font-medium text-muted-foreground">{t(`ironbee.${story}.label`)}</span>
        </div>
        <h3 className="mb-2 flex justify-center">
          <Link
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleScreenClick}
            className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Image
              src="/sponsors/ironbee.svg"
              alt="IronBee"
              width={2711}
              height={713}
              className="h-[26px] w-auto dark:hidden"
            />
            <Image
              src="/sponsors/ironbee-dark.svg"
              alt="IronBee"
              width={2711}
              height={713}
              className="h-[26px] w-auto hidden dark:block"
            />
            {product && <span className="text-sm font-bold text-foreground">{product}</span>}
          </Link>
        </h3>
        <p className="text-xs text-muted-foreground text-balance mb-3">{t(`ironbee.${story}.description`)}</p>

        <ul className="flex flex-wrap justify-center gap-1.5 mb-4">
          {features.map(({ key, icon: Icon, color }) => (
            <li
              key={key}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${PILL_CLASS[color]}`}
            >
              <Icon className="h-2.5 w-2.5" />
              {t(`ironbee.${story}.features.${key}`)}
            </li>
          ))}
        </ul>

        <Button
          asChild
          size="sm"
          className="w-full bg-[#141417] text-white hover:bg-[#141417]/90 dark:bg-[#e9e8e5] dark:text-[#141417] dark:hover:bg-[#f2f1ee]"
        >
          <Link href={url} target="_blank" rel="noopener noreferrer" onClick={handleActionClick}>
            {t("ironbee.cta")}
            <ArrowRight className="ml-2 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
