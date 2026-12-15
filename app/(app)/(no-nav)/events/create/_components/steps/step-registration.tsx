"use client";

import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PriceInput } from "@/domains/events/components/price-input";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { getCategory } from "@/domains/events/categories";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    <div className="flex flex-col gap-5">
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
          <FieldLabel htmlFor={field.name}>
            <Field data-invalid={fieldState.invalid} orientation="horizontal">
              <FieldContent>
                <FieldTitle>Requires Registration</FieldTitle>
                <FieldDescription>
                  {registrationRequired
                    ? "Required for this category"
                    : "Attendees must fill in a registration form"}
                </FieldDescription>
              </FieldContent>
              <Switch
                id={field.name}
                aria-invalid={fieldState.invalid}
                checked={field.value ?? false}
                onCheckedChange={field.onChange}
                disabled={registrationRequired}
              />
            </Field>
          </FieldLabel>
        )}
      />

      {requiresRegistration && (
        <Card variant="outline" size="sm">
          <CardHeader>
            <CardTitle>Registration options</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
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
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value)
                      )
                    }
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="collectPhone"
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  orientation="horizontal"
                  className="items-center justify-between gap-3"
                >
                  <FieldLabel
                    htmlFor={field.name}
                    className="text-muted-foreground font-normal"
                  >
                    Ask for phone number
                  </FieldLabel>
                  <Switch
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                    checked={field.value ?? false}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="collectNotes"
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  orientation="horizontal"
                  className="items-center justify-between gap-3"
                >
                  <FieldLabel
                    htmlFor={field.name}
                    className="text-muted-foreground font-normal"
                  >
                    Ask for dietary / accessibility needs
                  </FieldLabel>
                  <Switch
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                    checked={field.value ?? false}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />

            {partialDaysAllowed && (
              <Controller
                control={form.control}
                name="allowPartialDays"
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    orientation="horizontal"
                    className="items-center justify-between gap-3"
                  >
                    <FieldContent className="gap-0.5">
                      <FieldLabel
                        htmlFor={field.name}
                        className="text-muted-foreground font-normal"
                      >
                        Allow partial attendance
                      </FieldLabel>
                      <FieldDescription className="text-xs">
                        Let attendees choose which days to attend
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id={field.name}
                      aria-invalid={fieldState.invalid}
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                    />
                  </Field>
                )}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
