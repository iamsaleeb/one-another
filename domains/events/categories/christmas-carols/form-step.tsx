"use client";

import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { ListItemControls } from "@/domains/events/components/list-item-controls";
import { DetailItem, newItemId, OptionalTimeField } from "../form-parts";
import type { CarolsDetailsInput } from "./definition";

// The wizard step for a carols Event's details: its route and what to bring.
export function CarolsFormStep() {
  const form = useFormContext<{ details: CarolsDetailsInput }>();
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "details.route",
  });

  return (
    <div className="flex flex-col gap-5">
      <FieldSet className="gap-3">
        <FieldLegend>Route</FieldLegend>

        {fields.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No stops yet. Add the places you&apos;ll sing at, in order.
          </p>
        )}

        {fields.map((field, index) => (
          <DetailItem
            key={field.id}
            title={`Stop ${index + 1}`}
            controls={
              <ListItemControls
                name={`stop ${index + 1}`}
                index={index}
                count={fields.length}
                onMove={(to) => move(index, to)}
                onRemove={() => remove(index)}
              />
            }
          >
            <div className="grid grid-cols-[1fr_7rem] gap-2">
              <Controller
                control={form.control}
                name={`details.route.${index}.place`}
                render={({ field: f, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={f.name} className="text-xs">
                      Place
                    </FieldLabel>
                    <Input
                      id={f.name}
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. Oak Street care home"
                      {...f}
                      value={f.value ?? ""}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <OptionalTimeField name={`details.route.${index}.time`} />
            </div>
          </DetailItem>
        ))}

        <Button
          type="button"
          variant="outline"
          onClick={() =>
            append({
              id: newItemId(),
              place: "",
              time: "",
            })
          }
        >
          <Plus />
          Add Stop
        </Button>
      </FieldSet>

      <Controller
        control={form.control}
        name="details.bring"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              What to bring (optional)
            </FieldLabel>
            <Textarea
              id={field.name}
              aria-invalid={fieldState.invalid}
              rows={2}
              placeholder="e.g. Warm clothes, a torch, a song sheet"
              {...field}
              value={field.value ?? ""}
            />
            <FieldDescription className="text-xs">
              Shown on the event page.
            </FieldDescription>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </div>
  );
}
