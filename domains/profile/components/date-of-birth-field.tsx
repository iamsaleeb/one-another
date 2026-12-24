"use client";

import { useState } from "react";
import { format, parse } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { OnboardingInput } from "../validations/onboarding";

const fromStored = (value: string) => parse(value, "yyyy-MM-dd", new Date());

// The user's date of birth, picked from a calendar.
export function DateOfBirthField({
  size = "default",
  children,
}: {
  // As tall as the form's Inputs.
  size?: "default" | "lg";
  // A line of help under the field.
  children?: React.ReactNode;
}) {
  const { control } = useFormContext<OnboardingInput>();
  const [open, setOpen] = useState(false);

  return (
    <Controller
      control={control}
      name="dateOfBirth"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>
            Date of birth{" "}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </FieldLabel>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                id={field.name}
                aria-invalid={fieldState.invalid}
                type="button"
                variant="field"
                size={size}
                data-placeholder={field.value ? undefined : ""}
              >
                <CalendarIcon className="opacity-70" />
                {field.value
                  ? format(fromStored(field.value), "d MMMM yyyy")
                  : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                captionLayout="dropdown-years"
                selected={field.value ? fromStored(field.value) : undefined}
                onSelect={(date) => {
                  field.onChange(date ? format(date, "yyyy-MM-dd") : undefined);
                  setOpen(false);
                }}
                disabled={(date) => date > new Date()}
                startMonth={new Date(1920, 0)}
                endMonth={new Date()}
                defaultMonth={
                  field.value
                    ? fromStored(field.value)
                    : new Date(new Date().getFullYear() - 25, 0)
                }
              />
            </PopoverContent>
          </Popover>
          {children}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
