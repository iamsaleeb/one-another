"use client";

import {
  Controller,
  useFieldArray,
  useFormContext,
  useWatch,
} from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { newItemId, OptionalTimeField } from "../form-parts";
import type { CampDetailsInput } from "./definition";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    <Card variant="accent" size="sm">
      <CardHeader>
        <CardTitle className="text-primary">Camp Details</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* Agenda builder */}
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">Schedule / Agenda</p>

          {fields.length === 0 && (
            <p className="text-muted-foreground py-2 text-center text-xs">
              No agenda items yet. Add items to show attendees what&apos;s
              planned.
            </p>
          )}

          {fields.map((field, index) => (
            <Card key={field.id} variant="outline" size="sm">
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium">
                    Item {index + 1}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => remove(index)}
                    aria-label={`Remove item ${index + 1}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>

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
              </CardContent>
            </Card>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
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
            <Plus className="mr-1 size-4" />
            Add Agenda Item
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
