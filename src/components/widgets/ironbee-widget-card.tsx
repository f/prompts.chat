"use client";

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  BookOpen,
  Check,
  FileSearch,
  GitPullRequest,
  ListChecks,
  MessageSquareCode,
  MonitorPlay,
  MousePointer2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IronbeeMark } from "@/components/layout/ironbee-mark";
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

/** A product's icon, in its own color */
const ICON_CLASS: Record<PillColor, string> = {
  yellow: "text-[#b07d00] dark:text-[#f5c542]",
  red: "text-[#c62a2f] dark:text-[#ff8589]",
  green: "text-[#1a7f37] dark:text-[#57d27a]",
  blue: "text-[#0969da] dark:text-[#6cb6ff]",
  purple: "text-[#8250df] dark:text-[#c297ff]",
};

export const IRONBEE_STORY = { VERIFICATION: "verification", CODE_REVIEW: "codeReview", OVERVIEW: "overview" } as const;
export type IronbeeStory = (typeof IRONBEE_STORY)[keyof typeof IRONBEE_STORY];

/** What fills the card's screen: shots of a real run, or IronBee's products side by side */
const SCREEN = { SHOTS: "shots", PRODUCTS: "products" } as const;

interface Tagged {
  key: string;
  icon: LucideIcon;
  color: PillColor;
}

interface StoryBase {
  /** Tags the visit so the cards can be told apart */
  card: IronbeeCard;
  /** Product name written beside the logo, when the card is about one product */
  product?: string;
  /** Pills under the description; none when the screen already names them */
  features: readonly Tagged[];
}

type Story = StoryBase &
  (
    | {
        screen: typeof SCREEN.SHOTS;
        /** Folder under public/sponsors/ironbee/, with a dark/ copy of each shot for dark mode */
        folder: string;
        shots: readonly string[];
        /** The shot that stays on screen when the visitor asked for less motion */
        keyShot: number;
      }
    | { screen: typeof SCREEN.PRODUCTS }
  );

/** IronBee's products in the order of ironbee.ai's Features menu, each with a picture of its real work on prompts.chat */
const PRODUCTS: readonly Tagged[] = [
  { key: "codeReview", icon: MessageSquareCode, color: PILL_COLOR.YELLOW },
  { key: "verification", icon: ShieldCheck, color: PILL_COLOR.BLUE },
  { key: "codeWiki", icon: BookOpen, color: PILL_COLOR.PURPLE },
  { key: "codeSecurity", icon: ScanSearch, color: PILL_COLOR.GREEN },
];

/** The two product stories are IronBee's real run on prompts.chat pull request 26 */
const STORIES: Record<IronbeeStory, Story> = {
  // In the browser: creates a prompt, moves it to Writing, finds the edit form still on Coding; then the run in IronBee
  verification: {
    screen: SCREEN.SHOTS,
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
    screen: SCREEN.SHOTS,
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
  // The All view: IronBee's four products, one slide each
  overview: {
    screen: SCREEN.PRODUCTS,
    card: IRONBEE_CARD.OVERVIEW,
    features: [],
  },
};

/** Each shot stays long enough to read a line of it */
const SHOT_SECONDS = 2.4;
/** The card's width at each breakpoint, so the shots load at the size they show */
const SHOT_SIZES = "(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw";
/** Each product's slide stays long enough to take in its picture */
const SLIDE_SECONDS = 3.2;
/** A slide's moment (the comment, the red frame, the bars) lands this far into it */
const MOMENT_AT = 0.3;
/** The share of a slide spent fading in, and again fading out */
const FADE_SHARE = 0.06;
/** One blink of the light beside the label */
const TALLY_SECONDS = 1.6;

interface IronbeeWidgetCardProps {
  widgetId: string;
  story: IronbeeStory;
}

export function IronbeeWidgetCard({ widgetId, story }: IronbeeWidgetCardProps) {
  const t = useTranslations("widgets");
  const current = STORIES[story];
  const { card, product, features } = current;
  const url = ironbeeUrl(card);
  const loopSeconds =
    current.screen === SCREEN.SHOTS ? SHOT_SECONDS * current.shots.length : SLIDE_SECONDS * PRODUCTS.length;
  const stepShare = 100 / (current.screen === SCREEN.SHOTS ? current.shots.length : PRODUCTS.length);
  const moment = stepShare * MOMENT_AT;
  const fade = stepShare * FADE_SHARE;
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
          ${stepShare.toFixed(3)}% { opacity: 1; transform: scale(1.06); }
          ${(stepShare + 0.001).toFixed(3)}%, 100% { opacity: 0; transform: scale(1.06); }
        }
        @keyframes ibSlide {
          0% { opacity: 0; }
          ${fade.toFixed(3)}%, ${(stepShare - fade).toFixed(3)}% { opacity: 1; }
          ${stepShare.toFixed(3)}%, 100% { opacity: 0; }
        }
        @keyframes ibMoment {
          0%, ${moment.toFixed(3)}% { opacity: 0; transform: translateY(0.4em); }
          ${(moment + fade).toFixed(3)}%, ${stepShare.toFixed(3)}% { opacity: 1; transform: none; }
          ${(stepShare + 0.001).toFixed(3)}%, 100% { opacity: 0; transform: translateY(0.4em); }
        }
        @keyframes ibGrow {
          0%, ${moment.toFixed(3)}% { transform: scaleX(0); }
          ${(moment + fade * 3).toFixed(3)}%, 100% { transform: scaleX(1); }
        }
        @keyframes ibBar {
          0% { transform: scaleX(0); }
          ${stepShare.toFixed(3)}% { transform: scaleX(1); }
          ${(stepShare + 0.001).toFixed(3)}%, 100% { transform: scaleX(0); }
        }
        @keyframes ibTally {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }
        .ib-shot { opacity: 0; transform-origin: 30% 20%; animation: ibShot var(--ib-loop) linear infinite; }
        .ib-tally { animation: ibTally ${TALLY_SECONDS}s ease-in-out infinite; }
        .ib-slide { opacity: 0; animation: ibSlide var(--ib-loop) linear infinite; animation-delay: var(--ib-delay); }
        .ib-moment { animation: ibMoment var(--ib-loop) ease-out infinite backwards; animation-delay: calc(var(--ib-delay) + var(--ib-after, 0s)); }
        .ib-grow { transform-origin: left; animation: ibGrow var(--ib-loop) ease-out infinite; animation-delay: var(--ib-delay); }
        .ib-bar { transform-origin: left; animation: ibBar var(--ib-loop) linear infinite; animation-delay: var(--ib-delay); }
        @media (prefers-reduced-motion: reduce) {
          .ib-shot, .ib-tally, .ib-slide, .ib-moment, .ib-grow, .ib-bar { animation: none; }
          .ib-slide[data-key="true"] { opacity: 1; }
          .ib-shot[data-key="true"] { opacity: 1; }
        }
      `}</style>

      {/* Screen: shots of the real run one after another, or the products side by side */}
      <Link
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleScreenClick}
        aria-label={`IronBee: ${t(`ironbee.${story}.videoLabel`)}`}
        className="@container relative block aspect-video overflow-hidden bg-muted"
      >
        {current.screen === SCREEN.PRODUCTS && <ProductSlides />}
        {current.screen === SCREEN.SHOTS &&
          current.shots.map((name, index) => (
            <div
              key={name}
              data-shot={index}
              data-key={index === current.keyShot}
              aria-hidden="true"
              className="ib-shot absolute inset-0"
              style={{ animationDelay: `${-((current.shots.length - index) % current.shots.length) * SHOT_SECONDS}s` }}
            >
              <Image
                src={`/sponsors/ironbee/${current.folder}/${name}.jpg`}
                alt=""
                fill
                sizes={SHOT_SIZES}
                className="object-cover object-top dark:hidden"
              />
              <Image
                src={`/sponsors/ironbee/${current.folder}/dark/${name}.jpg`}
                alt=""
                fill
                sizes={SHOT_SIZES}
                className="object-cover object-top hidden dark:block"
              />
            </div>
          ))}
        {current.screen === SCREEN.SHOTS && (
          <div className="absolute inset-0 bg-gradient-to-t from-background from-[8%] via-background/30 to-transparent pointer-events-none" />
        )}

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
        <p className={`text-xs text-muted-foreground text-balance ${features.length > 0 ? "mb-3" : "mb-4"}`}>{t(`ironbee.${story}.description`)}</p>

        {features.length > 0 && (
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
        )}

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

/** The light each slide stands in, as RGB channels of its product's color */
const SLIDE_LIGHT: Record<string, string> = {
  codeReview: "245 180 0",
  verification: "56 139 253",
  codeWiki: "151 92 235",
  codeSecurity: "229 72 77",
};

/** IronBee's suggested fix on prompts.chat pull request 26: the line it adds, between the effect's first two */
const REVIEW_LINES = [
  { line: 457, code: "useEffect(() => {" },
  { line: null, code: '  if (mode === "edit" || initialData?.categoryId) return;', added: true },
  { line: 458, code: "  const lastCategoryId = localStorage.getItem(LAST_CATEGORY_KEY);" },
] as const;
const REVIEWED_PULL_REQUEST = 26;

/** What IronBee did in the browser on that pull request, and where it broke */
const VERIFICATION_STEPS = [
  { key: "create", passed: true },
  { key: "move", passed: true },
  { key: "stillOnCoding", passed: false },
] as const;

/** The prompts.chat Code Wiki: its page count and the Architecture page's first areas */
const WIKI_PAGE_COUNT = 18;
const WIKI_COMMIT = "3160a17";
/** Sheets fanned out under the front page */
const WIKI_PAGES_BEHIND = 2;
const WIKI_AREA_COUNT = 15;
const WIKI_AREAS = [
  ["pagesAndRoutes", 194],
  ["promptComponents", 163],
  ["bots", 56],
] as const;
/** How far each page under the front one turns away, in degrees */
const WIKI_FAN_DEGREES = 4;

/** How the security finding on prompts.chat's IronBee workflow happens, as IronBee drew it */
const SECURITY_PATH = ["collaborator", "workflow", "headCode"] as const;
const SECURITY_TARGET = "GITHUB_TOKEN";

/** Each step of a list lands this long after the one before */
const STEP_SECONDS = 0.22;
const HIGH_CLASS = "text-[#d9590b] dark:text-[#ff9b5c]";
/** A floating piece of UI: the page's own surface, lifted off the light */
const FLOAT_CLASS =
  "rounded-[0.45em] border border-border bg-background/95 shadow-[0_0.6em_1.6em_-0.8em_rgb(0_0_0/0.35)]";

function after(steps: number): CSSProperties {
  return { "--ib-after": `${steps * STEP_SECONDS}s` } as CSSProperties;
}

const SLIDE_MESSAGES = "widgets.ironbee.overview.slides";

function Severity({ kind }: { kind: "correctness" | "security" }) {
  const t = useTranslations(SLIDE_MESSAGES);
  return (
    <span className="text-[0.75em] text-muted-foreground">
      <span className={`font-semibold ${HIGH_CLASS}`}>{t("severity.high")}</span> · {t(`severity.${kind}`)}
    </span>
  );
}

function ReviewSlide() {
  const t = useTranslations(SLIDE_MESSAGES);
  return (
    <>
      <div dir="ltr" className={`absolute left-[10.5em] top-[2.2em] w-[20em] overflow-hidden ${FLOAT_CLASS}`}>
        <div className="border-b border-border px-[0.8em] py-[0.35em] font-mono text-[0.72em] text-muted-foreground">
          src/components/prompts/prompt-form.tsx
        </div>
        <div className="py-[0.3em] font-mono text-[0.75em] leading-[1.7]">
          {REVIEW_LINES.map(({ line, code, ...rest }) => {
            const added = "added" in rest;
            return (
              <div key={code} className={`flex whitespace-pre ${added ? "ib-moment bg-[#2da44e]/12" : ""}`}>
                <span className="w-[3em] shrink-0 pr-[0.6em] text-right text-muted-foreground/70">
                  {added ? "+" : line}
                </span>
                <span className={added ? "text-[#1a7f37] dark:text-[#57d27a]" : "text-foreground/80"}>{code}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className={`ib-moment absolute left-[1.4em] top-[7.4em] w-[19em] p-[0.6em] ${FLOAT_CLASS}`} style={after(2)}>
        <div className="mb-[0.25em] flex items-center gap-[0.45em]">
          <span className="flex h-[1.5em] w-[1.5em] items-center justify-center rounded-full bg-foreground text-background">
            <IronbeeMark className="h-[0.95em] w-[0.95em]" />
          </span>
          <span className="text-[0.8em] font-semibold text-foreground">IronBee</span>
          <Severity kind="correctness" />
        </div>
        <p className="line-clamp-3 text-[0.78em] font-medium leading-snug text-foreground">{t("review.title")}</p>
      </div>
    </>
  );
}

function VerificationSlide() {
  const t = useTranslations(SLIDE_MESSAGES);
  return (
    <>
      <div className={`absolute left-[14.6em] top-[1.8em] h-[11.4em] w-[16.6em] overflow-hidden ${FLOAT_CLASS}`}>
        <div className="flex items-center gap-[0.3em] border-b border-border px-[0.6em] py-[0.45em]">
          {["#ff5f57", "#febc2e", "#28c840"].map((dot) => (
            <span key={dot} className="h-[0.5em] w-[0.5em] rounded-full" style={{ background: dot }} />
          ))}
          <span className="ml-[0.4em] truncate text-[0.68em] text-muted-foreground">
            {t("verification.preview", { number: REVIEWED_PULL_REQUEST })}
          </span>
        </div>
        <div className="px-[0.9em] pt-[0.8em]">
          <div className="mb-[0.3em] text-[0.75em] font-semibold text-foreground">{t("verification.category")}</div>
          <div className="relative flex h-[2.1em] w-fit min-w-[10em] items-center justify-between gap-[0.8em] rounded-[0.35em] border border-border px-[0.6em] text-[0.82em] text-foreground">
            {t("verification.coding")}
            <span className="text-muted-foreground">⌄</span>
            <span className="ib-moment absolute -inset-[0.25em] rounded-[0.45em] border-2 border-[#e5484d]" style={after(3)} />
          </div>
          <div className="mt-[0.9em] space-y-[0.45em]">
            {[0.9, 0.7, 0.8].map((width) => (
              <div key={width} className="h-[0.45em] rounded-full bg-foreground/10" style={{ width: `${width * 100}%` }} />
            ))}
          </div>
        </div>
        <MousePointer2
          className="ib-moment absolute left-[9.6em] top-[5.4em] h-[1.6em] w-[1.6em] fill-foreground text-background"
          style={after(2)}
        />
      </div>
      <ul className="absolute left-[1.4em] top-[2.6em] w-[12.4em] space-y-[0.45em]">
        {VERIFICATION_STEPS.map(({ key, passed }, index) => (
          <li
            key={key}
            className={`ib-moment flex items-center gap-[0.5em] px-[0.6em] py-[0.45em] text-[0.75em] font-medium text-foreground ${FLOAT_CLASS}`}
            style={after(index)}
          >
            <span
              className={`flex h-[1.4em] w-[1.4em] shrink-0 items-center justify-center rounded-full ${
                passed ? "bg-[#2da44e]/15 text-[#1a7f37] dark:text-[#57d27a]" : "bg-[#e5484d]/15 text-[#c62a2f] dark:text-[#ff8589]"
              }`}
            >
              {passed ? <Check className="h-[0.9em] w-[0.9em]" /> : <X className="h-[0.9em] w-[0.9em]" />}
            </span>
            <span className="line-clamp-2 leading-tight">{t(`verification.steps.${key}`)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function WikiSlide() {
  const t = useTranslations(SLIDE_MESSAGES);
  const most = WIKI_AREAS[0][1];
  return (
    <>
      <div className="absolute left-[1.4em] top-[2.2em]">
        <div className="text-[3em] font-semibold leading-none tracking-tight text-foreground">{WIKI_PAGE_COUNT}</div>
        <div className="mt-[0.4em] text-[0.75em] leading-snug text-muted-foreground">
          {t("wiki.pages")}
          <br />
          {t.rich("wiki.writtenFrom", {
            commit: WIKI_COMMIT,
            mono: (chunks) => <span className="font-mono">{chunks}</span>,
          })}
        </div>
      </div>
      <div className="absolute left-[13em] top-[2em] h-[11.5em] w-[16.5em]">
        {Array.from({ length: WIKI_PAGES_BEHIND }, (_, index) => (
          <div
            key={index}
            className={`absolute inset-0 origin-bottom-left ${FLOAT_CLASS}`}
            style={{ transform: `rotate(${-(index + 1) * WIKI_FAN_DEGREES}deg) translateY(${-(index + 1) * 0.3}em)` }}
          />
        ))}
        <div className={`absolute inset-0 px-[0.9em] py-[0.7em] ${FLOAT_CLASS}`}>
          <div className="text-[1em] font-semibold text-foreground">{t("wiki.architecture")}</div>
          <div className="mb-[0.7em] text-[0.68em] text-muted-foreground">
            {t("wiki.areas", { count: WIKI_AREA_COUNT })}
          </div>
          <ul className="space-y-[0.55em]">
            {WIKI_AREAS.map(([area, files]) => (
              <li key={area}>
                <div className="flex justify-between gap-[0.5em] text-[0.7em]">
                  <span className="line-clamp-2 font-medium leading-tight text-foreground">{t(`wiki.areaNames.${area}`)}</span>
                  <span className="shrink-0 text-muted-foreground">{t("wiki.files", { count: files })}</span>
                </div>
                <div className="mt-[0.2em] h-[0.3em] rounded-full bg-foreground/10">
                  <div
                    className="ib-grow h-full rounded-full bg-[#8250df] dark:bg-[#c297ff]"
                    style={{ width: `${(files / most) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

function SecuritySlide() {
  const t = useTranslations(SLIDE_MESSAGES);
  const steps = [...SECURITY_PATH.map((step) => t(`security.${step}`)), SECURITY_TARGET];
  const last = steps.length - 1;
  return (
    <>
      <ol className="absolute left-[1.4em] top-[1.8em] w-[9em]">
        {steps.map((step, index) => (
          <li key={step} className="ib-moment flex flex-col items-start" style={after(index)}>
            {index > 0 && <span className="ms-[1em] h-[0.6em] w-px bg-foreground/30" />}
            <span
              className={`px-[0.6em] py-[0.3em] text-[0.72em] font-medium ${FLOAT_CLASS} ${
                index === last ? "border-[#e5484d]/50 font-mono text-[#c62a2f] dark:text-[#ff8589]" : "text-foreground"
              }`}
            >
              {step}
            </span>
          </li>
        ))}
      </ol>
      <div className="absolute left-[16.5em] top-[2.2em] flex flex-col items-center">
        <div className="flex h-[6em] w-[6em] items-center justify-center rounded-[1.2em] border border-[#e5484d]/40 bg-gradient-to-b from-background to-muted shadow-[0_1em_2.4em_-1em_rgb(229_72_77/0.7),inset_0_1px_0_rgb(255_255_255/0.15)]">
          <ShieldAlert className="h-[3em] w-[3em] text-[#e5484d]" strokeWidth={1.5} />
        </div>
        <div dir="ltr" className="mt-[0.6em] font-mono text-[0.7em] text-muted-foreground">
          .github/workflows/ironbee.yml
        </div>
        <Severity kind="security" />
        <div
          dir="ltr"
          className="ib-moment mt-[0.5em] rounded-[0.35em] border border-[#2da44e]/30 bg-[#2da44e]/12 px-[0.6em] py-[0.25em] font-mono text-[0.72em] text-[#1a7f37] dark:text-[#57d27a]"
          style={after(steps.length + 1)}
        >
          + persist-credentials: false
        </div>
      </div>
    </>
  );
}

const SLIDES: Record<string, () => ReactNode> = {
  codeReview: ReviewSlide,
  verification: VerificationSlide,
  codeWiki: WikiSlide,
  codeSecurity: SecuritySlide,
};

/** IronBee's four products one after another: each a piece of its real work on prompts.chat, lit in its color */
function ProductSlides() {
  const t = useTranslations("widgets");
  const delay = (index: number) => `${-((PRODUCTS.length - index) % PRODUCTS.length) * SLIDE_SECONDS}s`;
  return (
    <div className="absolute inset-0 bg-background text-[3.125cqw]">
      {PRODUCTS.map(({ key, icon: Icon, color }, index) => {
        const Slide = SLIDES[key];
        return (
          <div
            key={key}
            data-product={key}
            data-key={index === 0}
            className="ib-slide absolute inset-0 overflow-hidden"
            style={{ "--ib-delay": delay(index), "--ib-light": SLIDE_LIGHT[key] } as CSSProperties}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(75%_95%_at_75%_10%,rgb(var(--ib-light)/0.2),transparent_70%)] dark:bg-[radial-gradient(75%_95%_at_75%_10%,rgb(var(--ib-light)/0.3),transparent_70%)]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 text-foreground/[0.12] [background-image:radial-gradient(currentColor_0.06em,transparent_0.07em)] [background-size:1em_1em] [mask-image:radial-gradient(70%_90%_at_75%_10%,black,transparent_75%)]"
            />
            <Slide />
            <div className="absolute inset-x-0 bottom-0 h-[6em] bg-gradient-to-t from-background via-background/80 to-transparent" />
            <div className="absolute bottom-[1.1em] left-[1.4em] flex items-center gap-[0.5em]">
              <Icon className={`h-[1.3em] w-[1.3em] ${ICON_CLASS[color]}`} />
              <span className="text-[1.6em] font-semibold tracking-tight text-foreground">
                {t(`ironbee.overview.products.${key}`)}
              </span>
            </div>
          </div>
        );
      })}
      <div aria-hidden="true" className="absolute bottom-[1.75em] right-[1.4em] flex gap-[0.3em]">
        {PRODUCTS.map(({ key }, index) => (
          <span key={key} className="h-[0.25em] w-[1.6em] overflow-hidden rounded-full bg-foreground/15">
            <span className="ib-bar block h-full bg-foreground/70" style={{ "--ib-delay": delay(index) } as CSSProperties} />
          </span>
        ))}
      </div>
    </div>
  );
}
