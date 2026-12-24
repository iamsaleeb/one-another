"use client";

import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { SectionLabel } from "@/components/section-label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PriceInput } from "@/domains/events/components/price-input";
import { ChoiceCard } from "@/components/choice-card";
import { Card } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { getCategory } from "@/domains/events/categories";

export function StepRegistration() {
  const form = useFormContext<CreateEventInput>();

  const requiresRegistration = useWatch({
    control: form.control,
    name: "requiresRegistration",
  });
  const category = useWatch({ control: form.control, name: "category" });
  // Some Categories always take registrations, and only some let Attendees
  // choose their days. The server applies the same rules whatever is sent.
  const rules = getCategory(category);
  const registrationRequired = rules?.registration === "required";
  const partialDaysAllowed = !!rules?.partialDays;

  useEffect(() => {
    if (registrationRequired) form.setValue("requiresRegistration", true);
  }, [registrationRequired, form]);

  useEffect(() => {
    if (!partialDaysAllowed) form.setValue("allowPartialDays", false);
  }, [partialDaysAllowed, form]);

  return (
    <Collapsible
      open={requiresRegistration ?? false}
      className="flex flex-col gap-5"
    >
      <Controller
        control={form.control}
        name="price"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Price (optional)</FieldLabel>
            <PriceInput
              id={field.name}
              aria-invalid={fieldState.invalid}
              {...field}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="requiresRegistration"
        render={({ field, fieldState }) => (
          <ChoiceCard
            id={field.name}
            title="Requires Registration"
            description={
              registrationRequired
                ? "Required for this category"
                : "Attendees must fill in a registration form"
            }
            invalid={fieldState.invalid}
            disabled={registrationRequired}
          >
            {(control) => (
              <Switch
                {...control}
                aria-invalid={fieldState.invalid}
                checked={field.value ?? false}
                onCheckedChange={field.onChange}
                disabled={registrationRequired}
              />
            )}
          </ChoiceCard>
        )}
      />

      <CollapsibleContent>
        <Card variant="outline" size="compact">
          <SectionLabel>Registration options</SectionLabel>

          <Controller
            control={form.control}
            name="capacity"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  Spots available (optional)
                </FieldLabel>
                <Input
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  {...field}
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value === "" ? undefined : Number(e.target.value)
                    )
                  }
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          {partialDaysAllowed && (
            <Controller
              control={form.control}
              name="allowPartialDays"
              render={({ field, fieldState }) => (
                <ChoiceCard
                  id={field.name}
                  title="Allow partial attendance"
                  description="Let attendees choose which days to attend"
                  invalid={fieldState.invalid}
                >
                  {(control) => (
                    <Switch
                      {...control}
                      aria-invalid={fieldState.invalid}
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                    />
                  )}
                </ChoiceCard>
              )}
            />
          )}
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
}
