"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { ScrollFade } from "@animate-ui/react/primitives/effects/scroll-fade";
import { cn } from "@/lib/utils";
import { toneClass } from "@/lib/tones";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  WHEN_LABELS,
  WHEN_OPTIONS,
  TYPE_LABELS,
  TYPE_OPTIONS,
  type WhenFilter,
  type TypeFilter,
} from "@/lib/types/search";
import { TIME_ZONE_COOKIE } from "@/lib/search-range";
import { categoryLabel, categoryTone } from "@/domains/events/categories";
import { useShownCategories } from "@/hooks/use-open-categories";
import { browserTimeZone } from "@/lib/datetime";

interface SearchBarProps {
  initialQuery?: string;
  initialWhen?: WhenFilter;
  initialCategory?: string;
  initialType?: TypeFilter;
}

interface SearchOverrides {
  query?: string;
  when?: WhenFilter | undefined;
  category?: string;
  type?: TypeFilter;
}

function ActivePill({
  label,
  onRemove,
  className,
}: {
  label: string;
  onRemove: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="soft"
      size="sm"
      onClick={onRemove}
      aria-label={`Remove ${label} filter`}
      className={cn("rounded-full", className)}
    >
      {label}
      <X />
    </Button>
  );
}

export function SearchBar({
  initialQuery = "",
  initialWhen,
  initialCategory = "",
  initialType = "all",
}: SearchBarProps) {
  const router = useRouter();

  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [when, setWhen] = useState<WhenFilter | undefined>(initialWhen);
  const [category, setCategory] = useState(initialCategory);
  // A seasonal Category's filter shows only in its Season (its Events show
  // all year); one already filtered on stays.
  const categories = useShownCategories(category);
  const [type, setType] = useState<TypeFilter>(initialType);

  // Sync with URL changes (e.g. back/forward navigation). Adjusting state
  // during render avoids the extra render pass a syncing effect would cause.
  const initial = { initialQuery, initialWhen, initialCategory, initialType };
  const [prevInitial, setPrevInitial] = useState(initial);
  if (
    prevInitial.initialQuery !== initialQuery ||
    prevInitial.initialWhen !== initialWhen ||
    prevInitial.initialCategory !== initialCategory ||
    prevInitial.initialType !== initialType
  ) {
    setPrevInitial(initial);
    if (prevInitial.initialQuery !== initialQuery) setQuery(initialQuery);
    if (prevInitial.initialWhen !== initialWhen) setWhen(initialWhen);
    if (prevInitial.initialCategory !== initialCategory)
      setCategory(initialCategory);
    if (prevInitial.initialType !== initialType) setType(initialType);
  }

  // Tell the server this browser's timezone, so "Today" and "This Weekend"
  // are the searcher's days.
  useEffect(() => {
    const zone = browserTimeZone();
    document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  function buildUrl(overrides: SearchOverrides) {
    const q = overrides.query ?? query;
    const w = "when" in overrides ? overrides.when : when;
    const cat = "category" in overrides ? overrides.category : category;
    const t = overrides.type ?? type;

    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (t && t !== "all") params.set("type", t);
    if (cat) params.set("category", cat);
    if (w) params.set("when", w);

    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }

  function handleNavigate(overrides: SearchOverrides = {}) {
    router.push(buildUrl(overrides));
  }

  function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setOpen(false);
    handleNavigate();
  }

  function handleClear() {
    setQuery("");
    setWhen(undefined);
    setCategory("");
    setType("all");
    setOpen(false);
    router.push("/");
  }

  // A single ToggleGroup reports "" when its selected item is pressed again.
  function handleWhenChange(value: string) {
    const next = (value as WhenFilter) || undefined;
    setWhen(next);
    handleNavigate({ when: next });
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    handleNavigate({ category: value });
  }

  function handleTypeChange(value: string) {
    const next = (value as TypeFilter) || "all";
    setType(next);
    handleNavigate({ type: next });
  }

  const hasActiveFilters = !!when || !!category || (!!type && type !== "all");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="w-full">
          <form onSubmit={handleSubmit}>
            <InputGroup className="bg-card rounded-full shadow-none">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setOpen(true)}
                // Sending a search closes the filters, but the box keeps focus.
                onClick={() => setOpen(true)}
                placeholder="Search events & churches…"
              />
              <InputGroupAddon align="inline-end">
                {(query || hasActiveFilters) && (
                  <InputGroupButton
                    size="icon-sm"
                    onClick={handleClear}
                    className="rounded-full"
                    aria-label="Clear search"
                  >
                    <X />
                  </InputGroupButton>
                )}
                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Search"
                >
                  <Search />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>

          {/* Active filter pills */}
          {hasActiveFilters && (
            <div className="mt-2 flex flex-wrap gap-2 px-1">
              {when && (
                <ActivePill
                  label={WHEN_LABELS[when]}
                  onRemove={() => {
                    setWhen(undefined);
                    handleNavigate({ when: undefined });
                  }}
                />
              )}
              {category && (
                <ActivePill
                  label={categoryLabel(category)}
                  onRemove={() => {
                    setCategory("");
                    handleNavigate({ category: "" });
                  }}
                  className={categoryTone(category)}
                />
              )}
              {type && type !== "all" && (
                <ActivePill
                  label={TYPE_LABELS[type] ?? type}
                  onRemove={() => {
                    setType("all");
                    handleNavigate({ type: "all" });
                  }}
                />
              )}
            </div>
          )}
        </div>
      </PopoverAnchor>

      {/* Filters panel. Focus stays in the input, and pressing or focusing
          the search row itself does not close it. */}
      <PopoverContent
        align="start"
        className="flex w-(--radix-popover-trigger-width) flex-col gap-4 rounded-2xl p-4 shadow-lg"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (anchorRef.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {/* When */}
        <FieldSet className="gap-0">
          <FieldLegend variant="overline">When</FieldLegend>
          <ScrollFade
            orientation="horizontal"
            // The padding leaves room for the chips' tap areas, which it would clip.
            className="no-scrollbar -my-1 overflow-x-auto py-1"
          >
            <ToggleGroup
              type="single"
              value={when ?? ""}
              onValueChange={handleWhenChange}
              variant="chip"
              size="chip"
              spacing={2}
            >
              {WHEN_OPTIONS.map((opt) => (
                <ToggleGroupItem key={opt.value} value={opt.value}>
                  {opt.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </ScrollFade>
        </FieldSet>

        {/* Category */}
        <FieldSet className="gap-0">
          <FieldLegend variant="overline">Category</FieldLegend>
          <ToggleGroup
            type="single"
            value={category}
            onValueChange={handleCategoryChange}
            variant="chip"
            size="chip"
            spacing={2}
            className="flex-wrap"
          >
            {categories.map((cat) => (
              <ToggleGroupItem
                key={cat.id}
                value={cat.id}
                className={toneClass(cat.tone)}
              >
                {cat.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        {/* Type */}
        <FieldSet className="gap-0">
          <FieldLegend variant="overline">Type</FieldLegend>
          <ToggleGroup
            type="single"
            value={type}
            onValueChange={handleTypeChange}
            variant="outline"
            spacing={0}
            className="w-full"
          >
            {TYPE_OPTIONS.map((opt) => (
              <ToggleGroupItem
                key={opt.value}
                value={opt.value}
                className="flex-1"
              >
                {opt.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>
      </PopoverContent>
    </Popover>
  );
}
