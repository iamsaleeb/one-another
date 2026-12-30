"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { unreached } from "@/lib/unreached";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PhotoUploadField } from "@/components/photo-upload-field";
import {
  organiserSchema,
  type OrganiserInput,
} from "../validations/organisers";
import {
  createOrganiserAction,
  updateOrganiserAction,
} from "../actions/organisers";

// Creates an Organiser in a Church, or edits one. Its Church is fixed when
// it is created, so editing never shows it.
interface SavedOrganiser {
  id: string;
  name: string;
  description: string;
  photoUrl: string | null;
}

type OrganiserFormProps =
  | { churchId: string; organiser?: undefined }
  | { churchId?: undefined; organiser: SavedOrganiser };

export function OrganiserForm({ churchId, organiser }: OrganiserFormProps) {
  const form = useForm<OrganiserInput>({
    resolver: zodResolver(organiserSchema),
    defaultValues: {
      name: organiser?.name ?? "",
      description: organiser?.description ?? "",
      photoUrl: organiser?.photoUrl ?? undefined,
    },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    const saved = organiser
      ? updateOrganiserAction(organiser.id, data)
      : createOrganiserAction({ ...data, churchId: churchId ?? "" });
    const result = await saved.catch(unreached);
    if (result?.error) form.setError("root", { message: result.error });
    Object.entries(result?.fieldErrors ?? {}).forEach(([field, msgs]) =>
      form.setError(field as keyof OrganiserInput, { message: msgs[0] })
    );
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {form.formState.errors.root && (
        <Alert variant="destructive">
          <AlertDescription>
            {form.formState.errors.root.message}
          </AlertDescription>
        </Alert>
      )}

      <Controller
        control={form.control}
        name="photoUrl"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Photo (optional)</FieldLabel>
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
        name="name"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Name</FieldLabel>
            <Input
              id={field.name}
              aria-invalid={fieldState.invalid}
              placeholder="e.g. Youth"
              disabled={isSubmitting}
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
              placeholder="e.g. Youth meetings and retreats for high-schoolers"
              disabled={isSubmitting}
              {...field}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {organiser ? "Save changes" : "Create organiser"}
      </Button>
    </form>
  );
}
