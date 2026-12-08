"use client";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

const CADENCE_OPTIONS = [
  { value: "WEEKLY", label: "Weekly" },
  { value: "BIWEEKLY", label: "Bi-weekly" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "CUSTOM", label: "Custom" },
] as const;

interface CadenceSelectProps {
  id: string;
  value: string | undefined;
  onChange: (cadence: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}

// Picks how often a Series runs, with the platform's own picker.
export function CadenceSelect({
  id,
  value,
  onChange,
  disabled,
  invalid,
}: CadenceSelectProps) {
  return (
    <NativeSelect
      id={id}
      aria-invalid={invalid}
      value={value ?? ""}
      onValueChange={onChange}
      disabled={disabled}
    >
      <NativeSelectOption value="" disabled>
        How often does this series run?
      </NativeSelectOption>
      {CADENCE_OPTIONS.map((opt) => (
        <NativeSelectOption key={opt.value} value={opt.value}>
          {opt.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
