"use client";

import { useCallback } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { HostTarget } from "@/domains/roles/lib/host-target";
import { HostedByPicker } from "./hosted-by-picker";
import { hostOptions, showsHost } from "../lib/host-choice";

// The fields of an Event or Series form this reads and writes.
interface HostedFields {
  churchId: string;
  organiserId?: string | null;
}

// The "Hosted by" choice for the Event and Series forms, inside their
// FormProvider: it follows the form's Church and keeps `organiserId` on
// offer there. Hidden when the host can only be the Church itself.
export function HostedByField({ churches }: { churches: HostTarget[] }) {
  const { control, setValue } = useFormContext<HostedFields>();
  const churchId = useWatch({ control, name: "churchId" });
  const target = churches.find((c) => c.id === churchId);
  // Correcting the choice isn't the user's edit, so the form stays clean.
  const settle = useCallback(
    (organiserId: string | null) =>
      setValue("organiserId", organiserId, { shouldDirty: false }),
    [setValue]
  );

  return (
    <Controller
      control={control}
      name="organiserId"
      render={({ field, fieldState }) => (
        <Field
          data-invalid={fieldState.invalid}
          data-disabled={hostOptions(target).length === 1 || undefined}
          hidden={!showsHost(target)}
        >
          <FieldLabel htmlFor="organiserId">Hosted by</FieldLabel>
          <HostedByPicker
            id="organiserId"
            target={target}
            value={field.value}
            onChange={field.onChange}
            onSettle={settle}
            invalid={fieldState.invalid}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
