"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useFilterContext } from "./filter-context";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { X, Sparkles, Search, SlidersHorizontal, ExternalLink, Flame } from "lucide-react";
import Link from "next/link";
import config from "@/../prompts.config";
import { analyticsSearch } from "@/lib/analytics";
import { IRONBEE_WIKI_LINK, ironbeeCodeWikiUrl } from "@/lib/plugins/widgets/ironbee-links";
import { IronbeeMark } from "@/components/layout/ironbee-mark";

/** The first select of the sidebar: prompt type on /prompts, platform on /bots */
export interface PrimaryFilter {
  param: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  onSelect?: (value: string) => void;
}

interface PromptFiltersProps {
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    parentId: string | null;
    /** Shown next to the name when provided */
    count?: number;
  }>;
  tags: Array<{
    id: string;
    name: string;
    slug: string;
    color: string;
  }>;
  currentFilters: {
    q?: string;
    category?: string;
    tag?: string;
    sort?: string;
    ai?: string;
    trending?: string;
  } & Record<string, string | undefined>;
  aiSearchEnabled?: boolean;
  showTrendingFilter?: boolean;
  basePath?: string;
  /** Defaults to the prompt type; null for listings that have no such filter */
  primaryFilter?: PrimaryFilter | null;
  searchPlaceholder?: string;
  /** Listings without votes or dates to sort by hide the sort select */
  showSort?: boolean;
}

const promptTypes = ["TEXT", "STRUCTURED", "IMAGE", "VIDEO", "AUDIO"];

export function PromptFilters({ categories, tags, currentFilters, aiSearchEnabled, showTrendingFilter = false, basePath = "/prompts", primaryFilter, searchPlaceholder, showSort = true }: PromptFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations();
  const primary: PrimaryFilter | null = primaryFilter === null ? null : primaryFilter ?? {
    param: "type",
    label: t("prompts.promptType"),
    options: promptTypes.map((type) => ({ value: type, label: t(`prompts.types.${type.toLowerCase()}`) })),
    onSelect: (value) => {
      if (value !== "all") analyticsSearch.filter("type", value);
    },
  };
  const primaryValue = primary ? currentFilters[primary.param] : undefined;
  const [tagSearch, setTagSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const { setFilterPending } = useFilterContext();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);

  // The search inputs are uncontrolled; follow the URL when it changes from elsewhere (back/forward, clear)
  useEffect(() => {
    for (const input of [mobileSearchRef.current, desktopSearchRef.current]) {
      if (input && input !== document.activeElement) input.value = currentFilters.q ?? "";
    }
  }, [currentFilters.q]);

  const filteredTags = useMemo(() => {
    if (!tagSearch.trim()) return tags;
    const search = tagSearch.toLowerCase();
    return tags.filter((tag) => tag.name.toLowerCase().includes(search));
  }, [tags, tagSearch]);

  const updateFilter = (key: string, value: string | null) => {
    setFilterPending(true);
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    router.push(`${basePath}?${params.toString()}`);
  };

  const clearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setFilterPending(true);
    analyticsSearch.clearFilters();
    router.push(basePath);
  };

  const selectedTags = currentFilters.tag ? currentFilters.tag.split(",").filter(Boolean) : [];

  const trendingOnly = showTrendingFilter && currentFilters.trending === "1";

  const hasFilters = currentFilters.q || primaryValue || currentFilters.category || currentFilters.tag || currentFilters.sort || trendingOnly;

  const activeFilterCount = [primaryValue, currentFilters.category, currentFilters.tag, currentFilters.sort && currentFilters.sort !== "newest", trendingOnly].filter(Boolean).length;

  return (
    <div className="space-y-4">
    <div className="space-y-4 p-0 pt-4 border-t lg:pt-4 lg:p-4 lg:border lg:rounded-lg text-sm">
      {/* Mobile: Compact search with filter toggle */}
      <div className="lg:hidden space-y-3">
        {/* Search bar with AI toggle and filter toggle */}
        <div className="flex gap-1.5 items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              ref={mobileSearchRef}
              type="search"
              aria-label={t("search.search")}
              placeholder={searchPlaceholder ?? t("search.placeholder")}
              className="h-8 text-xs pl-8"
              defaultValue={currentFilters.q}
              onChange={(e) => {
                const value = e.target.value;
                setFilterPending(true);
                if (debounceRef.current) {
                  clearTimeout(debounceRef.current);
                }
                debounceRef.current = setTimeout(() => {
                  if (value) {
                    analyticsSearch.search(value, currentFilters.ai === "1");
                  }
                  updateFilter("q", value || null);
                }, 300);
              }}
            />
          </div>
          {aiSearchEnabled && (
            <div className="flex items-center gap-1 shrink-0">
              <Sparkles className="h-3 w-3 text-primary" />
              <Switch
                id="ai-search-mobile"
                checked={currentFilters.ai === "1"}
                onCheckedChange={(checked) => {
                  analyticsSearch.aiSearchToggle(checked);
                  updateFilter("ai", checked ? "1" : null);
                }}
              />
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2 relative shrink-0"
            onClick={() => setShowFilters(!showFilters)}
            aria-label={t("search.filters")}
            aria-expanded={showFilters}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] text-primary-foreground flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Collapsible filters */}
        {showFilters && (
          <div className="space-y-4 pt-2 border-t">
            <div className="flex items-center justify-between">
              <span className="font-medium text-xs uppercase text-muted-foreground">{t("search.filters")}</span>
              <Button 
                variant="ghost" 
                size="sm" 
                className={`h-6 text-xs px-2 ${hasFilters ? "visible" : "invisible"}`} 
                onClick={clearFilters}
              >
                <X className="h-3 w-3 mr-1" />{t("search.clear")}
              </Button>
            </div>
            {/* Mobile filters content rendered below */}
          </div>
        )}
      </div>

      {/* Desktop: Full filters */}
      <div className="hidden lg:block space-y-4">
        <div className="flex items-center justify-between h-6">
          <span className="font-medium text-xs uppercase text-muted-foreground">{t("search.filters")}</span>
          <Button 
            variant="ghost" 
            size="sm" 
            className={`h-6 text-xs px-2 ${hasFilters ? "visible" : "invisible"}`} 
            onClick={clearFilters}
          >
            <X className="h-3 w-3 mr-1" />{t("search.clear")}
          </Button>
        </div>

        {/* Search */}
        <div className="space-y-1.5">
          <Label className="text-xs" htmlFor="listing-search">{t("search.search")}</Label>
          <Input
            ref={desktopSearchRef}
            id="listing-search"
            type="search"
            placeholder={searchPlaceholder ?? t("search.placeholder")}
            className="h-8 text-sm"
            defaultValue={currentFilters.q}
            onChange={(e) => {
              const value = e.target.value;
              setFilterPending(true);
              if (debounceRef.current) {
                clearTimeout(debounceRef.current);
              }
              debounceRef.current = setTimeout(() => {
                if (value) {
                  analyticsSearch.search(value, currentFilters.ai === "1");
                }
                updateFilter("q", value || null);
              }, 300);
            }}
          />
        </div>

        {/* AI Search Toggle */}
        {aiSearchEnabled && (
          <div className="flex items-center justify-between py-1">
            <Label className="text-xs flex items-center gap-1.5 cursor-pointer" htmlFor="ai-search">
              <Sparkles className="h-3 w-3 text-primary" />
              {t("search.aiSearch")}
            </Label>
            <Switch
              id="ai-search"
              checked={currentFilters.ai === "1"}
              onCheckedChange={(checked) => {
                analyticsSearch.aiSearchToggle(checked);
                updateFilter("ai", checked ? "1" : null);
              }}
            />
          </div>
        )}
      </div>

      {/* Shared filters - shown on desktop always, on mobile when showFilters is true */}
      <div className={`space-y-4 ${showFilters ? "block" : "hidden"} lg:block`}>
      {showTrendingFilter && (
        <div className="flex items-center justify-between">
          <Label className="text-xs flex items-center gap-1.5 cursor-pointer" htmlFor="trending-only">
            <Flame className="h-3 w-3 text-orange-500" />
            {t("search.trendingOnly")}
          </Label>
          <Switch
            id="trending-only"
            checked={trendingOnly}
            onCheckedChange={(checked) => {
              if (checked) analyticsSearch.filter("trending", "1");
              updateFilter("trending", checked ? "1" : null);
            }}
          />
        </div>
      )}

      {/* Type (or platform) filter */}
      {primary && (
        <div className="space-y-1.5">
          <Label className="text-xs">{primary.label}</Label>
          <Select
            value={primaryValue || "all"}
            onValueChange={(value) => {
              primary.onSelect?.(value);
              updateFilter(primary.param, value === "all" ? null : value);
            }}
          >
            <SelectTrigger className="h-8 text-sm w-full">
              <SelectValue placeholder={t("common.all")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {primary.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Category filter */}
      {categories.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("prompts.promptCategory")}</Label>
          <Select
            value={currentFilters.category || "all"}
            onValueChange={(value) => {
              if (value !== "all") {
                analyticsSearch.filter("category", value);
              }
              updateFilter("category", value === "all" ? null : value);
            }}
          >
            <SelectTrigger className="h-8 text-sm w-full">
              <SelectValue placeholder={t("common.all")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {/* Parent categories */}
              {categories
                .filter((c) => c.id && !c.parentId)
                .map((parent) => (
                  <div key={parent.id}>
                    <SelectItem value={parent.slug} className="font-medium">
                      {parent.name}
                      {parent.count !== undefined && <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{parent.count}</span>}
                    </SelectItem>
                    {/* Child categories */}
                    {categories
                      .filter((c) => c.parentId === parent.id)
                      .map((child) => (
                        <SelectItem key={child.id} value={child.slug} className="pl-6 text-muted-foreground">
                          ↳ {child.name}
                          {child.count !== undefined && <span className="ml-1.5 text-xs tabular-nums">{child.count}</span>}
                        </SelectItem>
                      ))}
                  </div>
                ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Sort */}
      {showSort && (
      <div className="space-y-1.5">
        <Label className="text-xs">{t("search.sortBy")}</Label>
        <Select
          value={currentFilters.sort || "newest"}
          onValueChange={(value) => {
            analyticsSearch.sort(value);
            updateFilter("sort", value === "newest" ? null : value);
          }}
        >
          <SelectTrigger className="h-8 text-sm w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">{t("search.newest")}</SelectItem>
            <SelectItem value="oldest">{t("search.oldest")}</SelectItem>
            <SelectItem value="upvotes">{t("search.mostUpvoted")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("prompts.promptTags")}</Label>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder={t("search.searchTags")}
              className="h-7 text-xs pl-7"
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto">
            {filteredTags.filter((tag) => tag.id && tag.slug).map((tag) => {
              const isSelected = selectedTags.includes(tag.slug);
              return (
                <button
                  key={tag.id}
                  className="px-2 py-0.5 text-[11px] rounded border transition-colors"
                  style={
                    isSelected
                      ? { backgroundColor: tag.color, color: "white", borderColor: tag.color }
                      : { borderColor: tag.color + "40", color: tag.color }
                  }
                  onClick={() => {
                    let newTags: string[];
                    if (isSelected) {
                      // Remove tag
                      newTags = selectedTags.filter(t => t !== tag.slug);
                    } else {
                      // Add tag
                      newTags = [...selectedTags, tag.slug];
                      analyticsSearch.filter("tag", tag.slug);
                    }
                    updateFilter("tag", newTags.length > 0 ? newTags.join(",") : null);
                  }}
                >
                  {tag.name}
                </button>
              );
            })}
            {filteredTags.length === 0 && tagSearch && (
              <span className="text-xs text-muted-foreground">{t("search.noResults")}</span>
            )}
          </div>
        </div>
      )}
      </div>
    </div>

      {/* Footer links - desktop only */}
      <div className="hidden lg:block pt-2 space-y-2">
        <nav className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          {!config.homepage?.useCloneBranding && (
            <>
              <Link 
                href={ironbeeCodeWikiUrl(IRONBEE_WIKI_LINK.SIDEBAR)}
                target="_blank" 
                rel="noopener noreferrer"
                prefetch={false}
                className="hover:text-foreground flex items-center gap-1.5"
              >
                <IronbeeMark className="h-3 w-3 text-foreground" />
                IronBee Code Wiki
                <ExternalLink className="h-2.5 w-2.5 ml-auto opacity-50" />
              </Link>
              <Link href="/how-to-write-effective-prompts" prefetch={false} className="hover:text-foreground">
                {t("footer.howTo")}
              </Link>
              <Link href="/docs/self-hosting" prefetch={false} className="hover:text-foreground">
                {t("footer.docs")}
              </Link>
              <Link href="/docs/api" prefetch={false} className="hover:text-foreground">
                {t("footer.api")}
              </Link>
              <Link href="/privacy" prefetch={false} className="hover:text-foreground">
                {t("footer.privacy")}
              </Link>
              <Link href="/terms" prefetch={false} className="hover:text-foreground">
                {t("footer.terms")}
              </Link>
              <Link href="/support" prefetch={false} className="hover:text-foreground">
                {t("footer.support")}
              </Link>
              <Link href="/about" prefetch={false} className="hover:text-foreground">
                {t("footer.about")}
              </Link>
            </>
          )}
          <Link 
            href="https://github.com/f/prompts.chat" 
            target="_blank" 
            rel="noopener noreferrer"
            prefetch={false}
            className="hover:text-foreground flex items-center gap-1.5"
          >
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
            </svg>
            GitHub
            <ExternalLink className="h-2.5 w-2.5 ml-auto opacity-50" />
          </Link>
        </nav>
      </div>
      </div>
  );
}
