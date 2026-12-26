"use client";

import { useId } from "react";
import { Controller, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { formatDay } from "@/lib/coptic-calendar";
import {
  createDatedServiceAction,
  createFeastServiceAction,
  saveDatedServiceAction,
  saveFeastServiceAction,
} from "../actions/services";
import { FEAST_NAMES, feastDates, isFeast, REGULAR_NAMES } from "../names";
import type { DatedRow, FeastRow } from "../schedule";
import {
  specialServiceSchema,
  type SpecialServiceInput,
  type SpecialServiceValues,
} from "../validations/services";
import {
  BLANK_SERVICE,
  ServiceFields,
  ServiceNameField,
} from "./service-fields";
import { ServiceForm } from "./service-form";
import { useFreshForm, useSaveService } from "./use-save-service";

const FEASTS = { label: "Every year", options: FEAST_NAMES };
const ON_A_DATE = { label: "On one date", options: REGULAR_NAMES };

function DateField({ today }: { today: string }) {
  const { control } = useFormContext<SpecialServiceValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name="date"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>Date</FieldLabel>
          <Input
            id={id}
            type="date"
            min={today}
            aria-invalid={fieldState.invalid}
            {...field}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

interface SpecialServiceFormProps {
  churchId: string;
  // At the Church.
  today: string;
  service?: FeastRow | DatedRow;
}

// Adds a feast's service, held each year, or one on a date; or edits one, which
// stays the kind it is.
export function SpecialServiceForm(props: SpecialServiceFormProps) {
  // A feast's cancelled dates aren't in the form, and change beside it.
  const { formKey, onSaved } = useFreshForm({
    ...props.service,
    cancellations: undefined,
  });
  return <SpecialFields key={formKey} {...props} onSaved={onSaved} />;
}

function SpecialFields({
  churchId,
  today,
  service,
  onSaved,
}: SpecialServiceFormProps & { onSaved: () => void }) {
  const form = useForm<SpecialServiceValues, unknown, SpecialServiceInput>({
    resolver: zodResolver(specialServiceSchema),
    defaultValues: {
      ...BLANK_SERVICE,
      date: "",
      ...(service as Partial<SpecialServiceValues>),
    },
  });
  const onSubmit = useSaveService(
    form,
    churchId,
    (data) => {
      if (isFeast(data.name))
        return service
          ? saveFeastServiceAction(service.id, data)
          : createFeastServiceAction(churchId, data);
      return service
        ? saveDatedServiceAction(service.id, data)
        : createDatedServiceAction(churchId, data);
    },
    onSaved
  );
  const { isSubmitting } = form.formState;
  const name = useWatch({ control: form.control, name: "name" });

  let names = [FEASTS, ON_A_DATE];
  if (service) names = [isFeast(service.name) ? FEASTS : ON_A_DATE];

  return (
    <ServiceForm form={form} onSubmit={onSubmit}>
      <ServiceNameField prefix="" names={names} />
      {isFeast(name) ? (
        <FieldDescription>
          Held every year. Next on{" "}
          {feastDates(name, today).map(formatDay).join(", ")}.
        </FieldDescription>
      ) : (
        <DateField today={today} />
      )}
      <ServiceFields prefix="" />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {service ? "Save changes" : "Add service"}
      </Button>
    </ServiceForm>
  );
}
