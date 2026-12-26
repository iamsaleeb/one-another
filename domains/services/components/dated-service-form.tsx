"use client";

import { useId, useState } from "react";
import { Controller, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  createDatedServicesAction,
  saveDatedServiceAction,
} from "../actions/services";
import { suggestDates } from "../names";
import type { DatedRow } from "../schedule";
import {
  datedServiceSchema,
  type DatedServiceInput,
  type DatedServiceValues,
} from "../validations/services";
import {
  BLANK_SERVICE,
  ServiceFields,
  ServiceNameField,
} from "./service-fields";
import { ServiceForm } from "./service-form";
import { useFreshForm, useSaveService } from "./use-save-service";

function DateField({
  position,
  today,
  label,
  onEdit,
  onRemove,
}: {
  position: number;
  today: string;
  label: string;
  onEdit: () => void;
  onRemove?: () => void;
}) {
  const { control } = useFormContext<DatedServiceValues>();
  const id = useId();
  const name = `dates.${position}` as const;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              id={id}
              type="date"
              min={today}
              aria-invalid={fieldState.invalid}
              {...field}
              onChange={(event) => {
                onEdit();
                field.onChange(event);
              }}
            />
            {onRemove && (
              <Button
                type="button"
                variant="destructive-ghost"
                size="icon"
                onClick={onRemove}
                aria-label={`Remove date ${position + 1}`}
              >
                <Trash2 />
              </Button>
            )}
          </div>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

interface DatedServiceFormProps {
  churchId: string;
  // At the Church.
  today: string;
  service?: DatedRow;
}

// Adds a service on one or more dates, or edits one. Picking a feast fills in
// its dates, until the admin changes them.
export function DatedServiceForm(props: DatedServiceFormProps) {
  const { formKey, onSaved } = useFreshForm(props.service);
  return <DatedFields key={formKey} {...props} onSaved={onSaved} />;
}

function DatedFields({
  churchId,
  today,
  service,
  onSaved,
}: DatedServiceFormProps & { onSaved: () => void }) {
  const [edited, setEdited] = useState(service !== undefined);
  const form = useForm<DatedServiceValues, unknown, DatedServiceInput>({
    resolver: zodResolver(datedServiceSchema),
    defaultValues: service
      ? ({ ...service, dates: [service.date] } as DatedServiceValues)
      : { ...BLANK_SERVICE, dates: [""] },
  });
  const onSubmit = useSaveService(
    form,
    churchId,
    (data) =>
      service
        ? saveDatedServiceAction(service.id, data)
        : createDatedServicesAction(churchId, data),
    onSaved
  );
  const { isSubmitting, errors } = form.formState;
  const dates = useWatch({ control: form.control, name: "dates" });

  function setDates(next: string[]) {
    form.setValue("dates", next);
    form.clearErrors("dates");
  }
  function suggest(name: string) {
    if (edited) return;
    const suggested = suggestDates(name, today);
    setDates(suggested.length > 0 ? suggested : [""]);
  }

  return (
    <ServiceForm form={form} onSubmit={onSubmit}>
      <ServiceNameField prefix="" onPicked={suggest} />
      <div className="flex flex-col gap-3">
        {[...dates.keys()].map((position) => (
          <DateField
            key={position}
            position={position}
            today={today}
            label={dates.length > 1 ? `Date ${position + 1}` : "Date"}
            onEdit={() => setEdited(true)}
            onRemove={
              dates.length > 1
                ? () => {
                    setEdited(true);
                    setDates(dates.filter((_, i) => i !== position));
                  }
                : undefined
            }
          />
        ))}
        {/* About them all, such as one that has passed. */}
        <FieldError errors={[errors.dates?.root ?? messageOf(errors.dates)]} />
        {!service && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEdited(true);
              setDates([...dates, ""]);
            }}
          >
            <Plus />
            Add another date
          </Button>
        )}
      </div>
      <ServiceFields prefix="" />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {service ? "Save changes" : "Add service"}
      </Button>
    </ServiceForm>
  );
}

// An error set on the list itself, rather than on one of its dates.
function messageOf(error: unknown): { message?: string } | undefined {
  return error && !Array.isArray(error)
    ? (error as { message?: string })
    : undefined;
}
