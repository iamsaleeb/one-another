"use client";

import {
  Controller,
  useFieldArray,
  useFormContext,
  useWatch,
} from "react-hook-form";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { ListItemControls } from "@/domains/events/components/list-item-controls";
import { DetailItem, newItemId, OptionalTimeField } from "../form-parts";
import type { CampDetailsInput } from "./definition";

// The part of the Event form this step works on: a camp's details, and its
// dates, which bound the agenda.
interface CampForm {
  date: string;
  endDate: string;
  details: CampDetailsInput;
}

// The wizard step for a camp's details: its agenda.
export function CampFormStep() {
  const form = useFormContext<CampForm>();
  // A camp's days run from the Event's start to its end.
  const startDate = useWatch({ control: form.control, name: "date" });
  const endDate = useWatch({ control: form.control, name: "endDate" });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "details.agenda",
  });

  return (
    <FieldSet className="gap-3">
      <FieldLegend>Schedule</FieldLegend>

      {fields.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No agenda items yet. Add items to show attendees what&apos;s planned.
        </p>
      )}

      {fields.map((field, index) => (
        <DetailItem
          key={field.id}
          title={`Item ${index + 1}`}
          controls={
            <ListItemControls
              name={`item ${index + 1}`}
              index={index}
              count={fields.length}
              onRemove={() => remove(index)}
            />
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <Controller
              control={form.control}
              name={`details.agenda.${index}.date`}
              render={({ field: f, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={f.name} className="text-xs">
                    Date
                  </FieldLabel>
                  <Input
                    id={f.name}
                    aria-invalid={fieldState.invalid}
                    type="date"
                    min={startDate || undefined}
                    max={endDate || undefined}
                    {...f}
                    value={f.value ?? ""}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <OptionalTimeField name={`details.agenda.${index}.time`} />
          </div>

          <Controller
            control={form.control}
            name={`details.agenda.${index}.title`}
            render={({ field: f, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={f.name} className="text-xs">
                  Title
                </FieldLabel>
                <Input
                  id={f.name}
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Morning worship"
                  {...f}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name={`details.agenda.${index}.description`}
            render={({ field: f, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={f.name} className="text-xs">
                  Description (optional)
                </FieldLabel>
                <Textarea
                  id={f.name}
                  aria-invalid={fieldState.invalid}
                  rows={2}
                  {...f}
                  value={f.value ?? ""}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </DetailItem>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() =>
          append({
            id: newItemId(),
            date: startDate ?? "",
            time: undefined,
            title: "",
            description: undefined,
          })
        }
      >
        <Plus />
        Add Agenda Item
      </Button>
    </FieldSet>
  );
}
