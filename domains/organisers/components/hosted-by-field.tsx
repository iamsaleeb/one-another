"use client";

import type { ComponentProps } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { HostedByPicker } from "./hosted-by-picker";
import { hostOptions } from "../lib/host-choice";

// The "Hosted by" picker with its label, for the Event and Series forms.
// Both are hidden when there is nothing to choose, but the picker still keeps
// the form's choice on offer.
export function HostedByField({
  error,
  ...picker
}: Omit<ComponentProps<typeof HostedByPicker>, "id"> & {
  error?: { message?: string };
}) {
  return (
    <Field
      data-invalid={picker.invalid}
      hidden={hostOptions(picker.target).length <= 1}
    >
      <FieldLabel htmlFor="organiserId">Hosted by</FieldLabel>
      <HostedByPicker id="organiserId" {...picker} />
      <FieldError errors={[error]} />
    </Field>
  );
}
