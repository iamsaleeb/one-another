"use client";

import { useId } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LANGUAGES, NOTE_SUGGESTIONS, OTHER, type LanguageId } from "../names";
import { canRun, endsNextDay } from "../schedule";

// The fields every service form shares. `prefix` is where the service sits in
// the form: "" on its own, "services.3." for one of a list.

// Every field here holds text, whichever form it is in.
type TextValues = Record<string, string | undefined>;

interface FieldsProps {
  prefix: string;
}

interface OptionGroup {
  label?: string;
  options: ReadonlyArray<{ id: string; label: string }>;
}

export function SelectField({
  name,
  label,
  groups,
}: {
  name: string;
  label: string;
  groups: readonly OptionGroup[];
}) {
  const { control } = useFormContext<TextValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={id} aria-invalid={fieldState.invalid}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectGroup key={group.label ?? ""}>
                  {group.label && <SelectLabel>{group.label}</SelectLabel>}
                  {group.options.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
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
  names,
}: FieldsProps & {
  names: readonly OptionGroup[];
}) {
  const { control } = useFormContext<TextValues>();
  const name = useWatch({ control, name: `${prefix}name` });
  const customNameId = useId();
  const customName = `${prefix}customName`;
  return (
    <>
      <SelectField name={`${prefix}name`} label="Service" groups={names} />
      {name === OTHER && (
        <Controller
          control={control}
          name={customName}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={customNameId}>Service name</FieldLabel>
              <Input
                id={customNameId}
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
  const { control } = useFormContext<TextValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            id={id}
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
  const { control } = useFormContext<TextValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={id}>Language (optional)</FieldLabel>
          <Select
            value={field.value || NO_LANGUAGE}
            onValueChange={(picked) =>
              field.onChange(picked === NO_LANGUAGE ? "" : picked)
            }
          >
            <SelectTrigger id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_LANGUAGE}>Not specified</SelectItem>
              {(Object.keys(LANGUAGES) as LanguageId[]).map((language) => (
                <SelectItem key={language} value={language}>
                  {LANGUAGES[language]}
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
  const { control } = useFormContext<TextValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>Note (optional)</FieldLabel>
          <Input
            id={id}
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
  const { control } = useFormContext<TextValues>();
  const [start, end] = useWatch({
    control,
    name: [`${prefix}startTime`, `${prefix}endTime`],
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <TimeField name={`${prefix}startTime`} label="Start" />
        <TimeField name={`${prefix}endTime`} label="End (optional)" />
      </div>
      {start && end && endsNextDay(start, end) && canRun(start, end) && (
        <FieldDescription>Ends the next day.</FieldDescription>
      )}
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
