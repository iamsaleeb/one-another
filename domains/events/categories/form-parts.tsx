"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/section-label";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

// An id for a new item in a list of Category details, such as an agenda item
// or a route stop. It keys the item while the list is reordered.
export function newItemId(): string {
  return (
    crypto.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

// One item in a list of Category details, with its fields inside.
export function DetailItem({
  title,
  controls,
  children,
}: {
  title: string;
  // Its ListItemControls.
  controls: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card variant="outline" size="compact">
      <div className="flex items-center justify-between">
        <SectionLabel>{title}</SectionLabel>
        {controls}
      </div>
      {children}
    </Card>
  );
}

// An optional time of day (HH:MM) at `name` on the Event form, for an item
// in a list of Category details.
export function OptionalTimeField({ name }: { name: string }) {
  const { control } = useFormContext<Record<string, string | undefined>>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name} className="text-xs">
            Time (optional)
          </FieldLabel>
          <Input
            id={field.name}
            aria-invalid={fieldState.invalid}
            type="time"
            {...field}
            value={field.value ?? ""}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
