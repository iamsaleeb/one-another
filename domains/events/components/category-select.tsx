"use client";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { FieldDescription } from "@/components/ui/field";
import { useOpenCategories } from "@/hooks/use-open-categories";
import { closedMessage, getCategory } from "@/domains/events/categories";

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
      <NativeSelect
        id={id}
        wrapperClassName="w-full"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={invalid}
      >
        <NativeSelectOption value="" disabled>
          Select a category
        </NativeSelectOption>
        {categories.map((cat) => (
          <NativeSelectOption key={cat.id} value={cat.id}>
            {cat.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {warnIfClosed && chosen && closed && (
        <FieldDescription className="text-warning text-xs">
          {closedMessage(chosen)}
        </FieldDescription>
      )}
    </>
  );
}
