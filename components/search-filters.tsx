"use client";

import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChipButton, ChipToggle } from "@/components/filter-bar";
import {
  TYPE_OPTIONS,
  WHEN_LABELS,
  WHEN_OPTIONS,
  type TypeFilter,
  type WhenFilter,
} from "@/lib/types/search";
import type { SearchParams } from "@/lib/validations/search";
import { searchUrl } from "@/lib/search-url";
import { categoryLabel } from "@/domains/events/categories";
import { useOpenCategories } from "@/hooks/use-open-categories";

// "" stands for no filter, as a menu's radio items need a value.
const ANY = "";

const TYPE_CHIP_LABELS: Record<TypeFilter, string> = {
  all: "Events & churches",
  events: "Events",
  churches: "Churches",
};

interface ChipMenuProps {
  label: string;
  active: boolean;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

// A chip that opens a short list to pick one from.
function ChipMenu({ label, active, value, options, onChange }: ChipMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ChipButton active={active}>{label}</ChipButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// The search's chips: the day, the Category, what to list, and only what
// followed Churches hold. Each choice is a new URL, so Back undoes it.
export function SearchFilters({
  params,
  isAuthenticated,
}: {
  params: SearchParams;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  // A seasonal Category's filter shows only in its Season (its Events show
  // all year); one already filtered on stays.
  const { categories } = useOpenCategories(params.category ?? "");
  const go = (change: Partial<SearchParams>) =>
    router.push(searchUrl({ ...params, ...change }));

  return (
    <>
      <ChipMenu
        label={params.when ? WHEN_LABELS[params.when] : "Any day"}
        active={!!params.when}
        value={params.when ?? ANY}
        options={[{ value: ANY, label: "Any day" }, ...WHEN_OPTIONS]}
        onChange={(v) => go({ when: (v as WhenFilter) || undefined })}
      />
      <ChipMenu
        label={params.category ? categoryLabel(params.category) : "Category"}
        active={!!params.category}
        value={params.category ?? ANY}
        options={[
          { value: ANY, label: "Any category" },
          ...categories.map((c) => ({ value: c.id, label: c.label })),
        ]}
        onChange={(v) => go({ category: v || undefined })}
      />
      {params.q && (
        <ChipMenu
          label={TYPE_CHIP_LABELS[params.type]}
          active={params.type !== "all"}
          value={params.type}
          options={TYPE_OPTIONS.map((o) => ({
            value: o.value,
            label: TYPE_CHIP_LABELS[o.value],
          }))}
          onChange={(v) => go({ type: v as TypeFilter })}
        />
      )}
      {isAuthenticated && (
        <ChipToggle
          pressed={params.following}
          onPressedChange={(following) => go({ following })}
        >
          Following
        </ChipToggle>
      )}
    </>
  );
}
