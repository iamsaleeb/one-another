"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LANGUAGES,
  NOTE_SUGGESTIONS,
  OTHER,
  SERVICE_NAMES,
  type LanguageId,
} from "../names";

// The fields every service form shares. `prefix` is where the service sits in
// the form: "" on its own, "services.3." for one of a list.

interface FieldsProps {
  prefix: string;
}

export function SelectField({
  name,
  label,
  options,
  onPicked,
}: {
  name: string;
  label: string;
  options: ReadonlyArray<{ id: string; label: string }>;
  onPicked?: (id: string) => void;
}) {
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select
            value={field.value}
            onValueChange={(id) => {
              field.onChange(id);
              onPicked?.(id);
            }}
          >
            <SelectTrigger id={name} aria-invalid={fieldState.invalid}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

// Which service it is, and what to call one that isn't in the list.
export function ServiceNameField({
  prefix,
  weeklyOnly = false,
  onPicked,
}: FieldsProps & {
  weeklyOnly?: boolean;
  onPicked?: (id: string) => void;
}) {
  const { control } = useFormContext();
  const name = useWatch({ control, name: `${prefix}name` });
  const customName = `${prefix}customName`;
  return (
    <>
      <SelectField
        name={`${prefix}name`}
        label="Service"
        options={SERVICE_NAMES.filter((n) => n.weekly || !weeklyOnly)}
        onPicked={onPicked}
      />
      {name === OTHER && (
        <Controller
          control={control}
          name={customName}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={customName}>Service name</FieldLabel>
              <Input
                id={customName}
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Hymns Class"
                {...field}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      )}
    </>
  );
}

function TimeField({ name, label }: { name: string; label: string }) {
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Input
            id={name}
            type="time"
            aria-invalid={fieldState.invalid}
            {...field}
            value={field.value ?? ""}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

// A Select has no empty value, and a language is optional.
const NO_LANGUAGE = "NONE";

function LanguageField({ name }: { name: string }) {
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={name}>Language (optional)</FieldLabel>
          <Select
            value={field.value || NO_LANGUAGE}
            onValueChange={(id) => field.onChange(id === NO_LANGUAGE ? "" : id)}
          >
            <SelectTrigger id={name}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_LANGUAGE}>Not specified</SelectItem>
              {(Object.keys(LANGUAGES) as LanguageId[]).map((id) => (
                <SelectItem key={id} value={id}>
                  {LANGUAGES[id]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    />
  );
}

function NoteField({ name }: { name: string }) {
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>Note (optional)</FieldLabel>
          <Input
            id={name}
            aria-invalid={fieldState.invalid}
            placeholder="e.g. Upper church"
            {...field}
          />
          <div className="flex flex-wrap gap-2">
            {NOTE_SUGGESTIONS.map((note) => (
              <Button
                key={note}
                type="button"
                size="sm"
                variant={field.value === note ? "soft" : "outline"}
                aria-pressed={field.value === note}
                onClick={() => field.onChange(field.value === note ? "" : note)}
              >
                {note}
              </Button>
            ))}
          </div>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

export function ServiceTimeFields({ prefix }: FieldsProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TimeField name={`${prefix}startTime`} label="Start" />
      <TimeField name={`${prefix}endTime`} label="End (optional)" />
    </div>
  );
}

// What tells it apart from another of the same service.
export function ServiceDetailFields({ prefix }: FieldsProps) {
  return (
    <>
      <LanguageField name={`${prefix}language`} />
      <NoteField name={`${prefix}note`} />
    </>
  );
}

export function ServiceFields({ prefix }: FieldsProps) {
  return (
    <>
      <ServiceTimeFields prefix={prefix} />
      <ServiceDetailFields prefix={prefix} />
    </>
  );
}

// A new service, before anything is typed.
export const BLANK_SERVICE = {
  name: "DIVINE_LITURGY",
  customName: "",
  language: "",
  note: "",
  startTime: "",
  endTime: "",
} as const;
