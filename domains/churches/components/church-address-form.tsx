"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { AddressPicker } from "@/domains/locations/components/address-picker";
import type { AddressChoice } from "@/domains/locations/lib/place";
import { saveChurchAddressAction } from "../actions/address";
import {
  churchAddressSchema,
  type ChurchAddressInput,
} from "../validations/churches";

interface ChurchAddressFormProps {
  churchId: string;
  address: AddressChoice | null;
}

export function ChurchAddressForm({
  churchId,
  address,
}: ChurchAddressFormProps) {
  const form = useForm<ChurchAddressInput>({
    resolver: zodResolver(churchAddressSchema),
    defaultValues: { address },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    const result = await saveChurchAddressAction(churchId, data);
    if (result?.error) form.setError("root", { message: result.error });
    const message = result?.fieldErrors?.address?.[0];
    if (message) form.setError("address", { message });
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
        name="address"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Address</FieldLabel>
            <AddressPicker
              id={field.name}
              value={field.value}
              onChange={field.onChange}
              invalid={fieldState.invalid}
              disabled={isSubmitting}
            />
            <FieldDescription>
              Upcoming events at the church move to this address. Past events
              keep the old one.
            </FieldDescription>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        Save changes
      </Button>
    </form>
  );
}
