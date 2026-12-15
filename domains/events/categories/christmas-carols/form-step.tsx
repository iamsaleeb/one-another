"use client";

import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { newItemId, OptionalTimeField } from "../form-parts";
import type { CarolsDetailsInput } from "./definition";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// The wizard step for a carols Event's details: its route and what to bring.
export function CarolsFormStep() {
  const form = useFormContext<{ details: CarolsDetailsInput }>();
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "details.route",
  });

  return (
    <Card variant="accent" size="sm">
      <CardHeader>
        <CardTitle className="text-primary">Christmas Carols Details</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">Route</p>

          {fields.length === 0 && (
            <p className="text-muted-foreground py-2 text-center text-xs">
              No stops yet. Add the places you&apos;ll sing at, in order.
            </p>
          )}

          {fields.map((field, index) => (
            <Card key={field.id} variant="outline" size="sm">
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground text-xs font-medium">
                    Stop {index + 1}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                      aria-label={`Move stop ${index + 1} up`}
                    >
                      <ChevronUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, index + 1)}
                      aria-label={`Move stop ${index + 1} down`}
                    >
                      <ChevronDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => remove(index)}
                      aria-label={`Remove stop ${index + 1}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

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
                place: "",
                time: "",
              })
            }
          >
            <Plus className="mr-1 size-4" />
            Add Stop
          </Button>
        </div>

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
      </CardContent>
    </Card>
  );
}
