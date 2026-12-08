"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Repeat } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { PhotoUploadField } from "@/components/photo-upload-field";
import { CategorySelect } from "@/domains/events/components/category-select";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { HostedByField } from "@/domains/organisers";
import type { HostTarget, OrganiserRef } from "@/domains/roles/lib/host-target";

interface StepBasicsProps {
  churches: HostTarget[];
  series?: {
    id: string;
    name: string;
    churchId: string;
    churchName: string;
    organiser: OrganiserRef | null;
  } | null;
  // A published Event stays in its Church and with its Organiser, so they
  // are shown, not edited.
  fixedChurch?: { id: string; name: string } | null;
  fixedOrganiser?: OrganiserRef | null;
  // A published Event keeps its Category.
  categoryLocked?: boolean;
}

export function StepBasics({
  churches,
  series,
  fixedChurch,
  fixedOrganiser,
  categoryLocked,
}: StepBasicsProps) {
  const form = useFormContext<CreateEventInput>();
  // A session lives in its Series' Church, with its Series' Organiser.
  const shownChurch = series
    ? { id: series.churchId, name: series.churchName }
    : fixedChurch;
  const shownOrganiser = series ? series.organiser : fixedOrganiser;

  return (
    <div className="flex flex-col gap-5">
      {series && (
        <div className="bg-primary/10 flex items-center gap-2 rounded-xl px-3 py-2.5">
          <Repeat className="text-primary size-4 shrink-0" />
          <p className="text-primary text-sm font-medium">
            Session for: {series.name}
          </p>
        </div>
      )}

      <Controller
        control={form.control}
        name="photoUrl"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Cover Photo (optional)</FieldLabel>
            <PhotoUploadField
              id={field.name}
              aria-invalid={fieldState.invalid}
              variant="cover"
              value={field.value}
              onChange={field.onChange}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Title</FieldLabel>
            <Input
              id={field.name}
              aria-invalid={fieldState.invalid}
              placeholder="e.g. Sunday Evening Worship"
              {...field}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="description"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Description</FieldLabel>
            <Textarea
              id={field.name}
              aria-invalid={fieldState.invalid}
              rows={4}
              placeholder="e.g. Join us for an evening of worship, prayer and community. All are welcome."
              {...field}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="category"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Category</FieldLabel>
            <CategorySelect
              id={field.name}
              value={field.value}
              onChange={field.onChange}
              disabled={categoryLocked}
              invalid={fieldState.invalid}
              warnIfClosed={!categoryLocked}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      {shownChurch ? (
        <Field data-disabled>
          <FieldLabel htmlFor="church">Church</FieldLabel>
          <Select value={shownChurch.id} disabled>
            <SelectTrigger id="church">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={shownChurch.id}>{shownChurch.name}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      ) : (
        <Controller
          control={form.control}
          name="churchId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Church</FieldLabel>
              <NativeSelect
                id={field.name}
                wrapperClassName="w-full"
                aria-invalid={fieldState.invalid}
                value={field.value ?? ""}
                onChange={(e) => field.onChange(e.target.value)}
              >
                <NativeSelectOption value="" disabled>
                  Select a church
                </NativeSelectOption>
                {churches.map((church) => (
                  <NativeSelectOption key={church.id} value={church.id}>
                    {church.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      )}

      {shownChurch ? (
        shownOrganiser && (
          <Field data-disabled>
            <FieldLabel htmlFor="organiser">Hosted by</FieldLabel>
            <Select value={shownOrganiser.id} disabled>
              <SelectTrigger id="organiser">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={shownOrganiser.id}>
                  {shownOrganiser.name}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )
      ) : (
        <HostedByField churches={churches} />
      )}
    </div>
  );
}
