"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Masonry } from "@/components/ui/masonry";
import { PromptCard, type PromptCardProps } from "@/components/prompts/prompt-card";
import { WidgetCard } from "@/components/prompts/widget-card";
import { injectWidgets, isWidget, type WidgetContext } from "@/lib/plugins/widgets";

export interface PromptListProps {
  prompts: PromptCardProps["prompt"][];
  currentPage: number;
  totalPages: number;
  pinnedIds?: Set<string>;
  showPinButton?: boolean;
  /** Inject the widgets of this surface; without it the list shows prompts only */
  widgets?: { context: WidgetContext; totalItems: number };
}

export function PromptList({ prompts, currentPage, totalPages, pinnedIds, showPinButton = false, widgets }: PromptListProps) {
  const t = useTranslations("prompts");
  const [isMounted, setIsMounted] = useState(false);

  // Set mounted state after hydration
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- widgets are injected only after hydration
    setIsMounted(true);
  }, []);

  if (prompts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <SearchX className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium mb-1">{t("noPrompts")}</h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          {t("noPromptsDescription")}
        </p>
      </div>
    );
  }

  // Like the infinite list, widgets are injected only after mount to prevent hydration mismatch
  const itemsToRender =
    widgets && isMounted ? injectWidgets(prompts, widgets.context, { totalItems: widgets.totalItems }) : prompts;

  return (
    <div className="space-y-4">
      <Masonry columnCount={{ default: 1, md: 2, lg: 3 }} gap={16}>
        {itemsToRender.map((item) =>
          isWidget(item) ? (
            <WidgetCard key={item.id} prompt={item} />
          ) : (
            <PromptCard
              key={item.id}
              prompt={item}
              showPinButton={showPinButton}
              isPinned={pinnedIds?.has(item.id) ?? false}
            />
          )
        )}
      </Masonry>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button variant="outline" size="sm" className="h-7 text-xs" disabled={currentPage <= 1} asChild={currentPage > 1}>
            {currentPage > 1 ? <Link href={`?page=${currentPage - 1}`} prefetch={false}>Previous</Link> : <span>Previous</span>}
          </Button>
          <span className="text-xs text-muted-foreground">{currentPage} / {totalPages}</span>
          <Button variant="outline" size="sm" className="h-7 text-xs" disabled={currentPage >= totalPages} asChild={currentPage < totalPages}>
            {currentPage < totalPages ? <Link href={`?page=${currentPage + 1}`} prefetch={false}>Next</Link> : <span>Next</span>}
          </Button>
        </div>
      )}
    </div>
  );
}
