"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatFullAddress, type AddressParts } from "@/lib/address";
import type { AddressChoice } from "../lib/place";
import { AddressPicker } from "./address-picker";

interface PlaceFormValues {
  atChurch?: boolean;
  address?: AddressChoice | null;
  location?: string;
}

interface PlaceFieldProps {
  // The Church's address; null when it has none, undefined when no Church is
  // chosen yet.
  churchAddress: AddressParts | null | undefined;
  disabled?: boolean;
}

// Where an Event or Series is held: at its Church, or at an address of its
// own, with optional details for finding it once there. Reads and writes
// `atChurch`, `address` and `location` on the surrounding form.
export function PlaceField({ churchAddress, disabled }: PlaceFieldProps) {
  const { control, clearErrors } = useFormContext<PlaceFormValues>();
  const atChurch = useWatch({ control, name: "atChurch" }) ?? true;

  return (
    <>
      <Controller
        control={control}
        name="atChurch"
        render={({ field }) => (
          <Field>
            <FieldLabel id="place-label">Address</FieldLabel>
            <RadioGroup
              aria-labelledby="place-label"
              value={atChurch ? "church" : "elsewhere"}
              onValueChange={(value) => {
                field.onChange(value === "church");
                clearErrors("address");
              }}
              disabled={disabled}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="church" id="place-church" />
                <Label htmlFor="place-church" className="font-normal">
                  At the church
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="elsewhere" id="place-elsewhere" />
                <Label htmlFor="place-elsewhere" className="font-normal">
                  Somewhere else
                </Label>
              </div>
            </RadioGroup>
          </Field>
        )}
      />

      <Controller
        control={control}
        name="address"
        render={({ field, fieldState }) => (
          // Nothing to show until a Church is chosen, so no gap either.
          <Field data-invalid={fieldState.invalid} className="empty:hidden">
            {atChurch ? (
              churchAddress !== undefined && (
                <FieldDescription>
                  {churchAddress
                    ? formatFullAddress(churchAddress)
                    : "This church has no address yet. A church admin can add one from the church\u2019s page."}
                </FieldDescription>
              )
            ) : (
              <>
                <FieldLabel htmlFor={field.name} className="sr-only">
                  Address
                </FieldLabel>
                <AddressPicker
                  id={field.name}
                  value={field.value}
                  onChange={(choice) => {
                    field.onChange(choice);
                    // Its "choose an address" error is answered now.
                    clearErrors("address");
                  }}
                  invalid={fieldState.invalid}
                  disabled={disabled}
                />
              </>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="location"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Location details (optional)
            </FieldLabel>
            <Input
              id={field.name}
              aria-invalid={fieldState.invalid}
              placeholder="e.g. Main Hall"
              disabled={disabled}
              {...field}
              value={field.value ?? ""}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </>
  );
}
