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
import type { CarolsDetailsInput } from "./definition";

// The wizard step for a carols Event's details: its route and what to bring.
export function CarolsFormStep() {
  const form = useFormContext<{ details: CarolsDetailsInput }>();
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "details.route",
  });

  return (
    <div className="border-primary/20 bg-primary/5 flex flex-col gap-4 rounded-2xl border-2 px-4 py-4">
      <p className="text-primary text-sm font-semibold">
        Christmas Carols Details
      </p>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Route</p>

        {fields.length === 0 && (
          <p className="text-muted-foreground py-2 text-center text-xs">
            No stops yet. Add the places you&apos;ll sing at, in order.
          </p>
        )}

        {fields.map((field, index) => (
          <div
            key={field.id}
            className="bg-card flex flex-col gap-2 rounded-xl border px-3 py-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground text-xs font-medium">
                Stop {index + 1}
              </p>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                  aria-label={`Move stop ${index + 1} up`}
                >
                  <ChevronUp className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  disabled={index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                  aria-label={`Move stop ${index + 1} down`}
                >
                  <ChevronDown className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive size-7"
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
              <Controller
                control={form.control}
                name={`details.route.${index}.time`}
                render={({ field: f, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={f.name} className="text-xs">
                      Time (optional)
                    </FieldLabel>
                    <Input
                      id={f.name}
                      aria-invalid={fieldState.invalid}
                      type="time"
                      {...f}
                      value={f.value ?? ""}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() =>
            append({
              id:
                crypto.randomUUID?.() ??
                `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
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
    </div>
  );
}
