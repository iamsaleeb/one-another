"use client";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

interface ChurchSelectProps {
  id: string;
  churches: ReadonlyArray<{ id: string; name: string }>;
  value: string | undefined;
  onChange: (churchId: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}

// Picks the Church something is hosted in, with the platform's own picker.
export function ChurchSelect({
  id,
  churches,
  value,
  onChange,
  disabled,
  invalid,
}: ChurchSelectProps) {
  return (
    <NativeSelect
      id={id}
      aria-invalid={invalid}
      value={value ?? ""}
      onValueChange={onChange}
      disabled={disabled}
    >
      <NativeSelectOption value="" disabled>
        Select a church
      </NativeSelectOption>
      {churches.map((church) => (
        <NativeSelectOption key={church.id} value={church.id}>
          {church.name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
