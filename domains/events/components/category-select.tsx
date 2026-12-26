"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldDescription } from "@/components/ui/field";
import { useOpenCategories } from "@/hooks/use-open-categories";
import { closedMessage, getCategory } from "@/domains/events/categories";
import { todayIn } from "@/domains/events/categories/season";
import { browserTimeZone } from "@/lib/datetime";

interface CategorySelectProps {
  id: string;
  value: string | undefined;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  // Say so when the chosen Category is closed (out of Season or retired):
  // saving it would be refused. Off where the Category is already fixed.
  warnIfClosed?: boolean;
}

// Picks a Category among those open today (see Season in GLOSSARY.md). One
// already chosen stays listed even once closed, so it still shows.
export function CategorySelect({
  id,
  value,
  onChange,
  disabled,
  invalid,
  warnIfClosed,
}: CategorySelectProps) {
  const { categories, isOpen } = useOpenCategories(value);
  const chosen = getCategory(value);
  const closed = !!chosen && !isOpen(chosen.id);

  return (
    <>
      <Select onValueChange={onChange} value={value ?? ""} disabled={disabled}>
        <SelectTrigger id={id} aria-invalid={invalid}>
          <SelectValue placeholder="Select a category" />
        </SelectTrigger>
        <SelectContent>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>
              {cat.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {warnIfClosed && chosen && closed && (
        <FieldDescription className="text-warning text-xs">
          {closedMessage(chosen, todayIn(new Date(), browserTimeZone()))}
        </FieldDescription>
      )}
    </>
  );
}
