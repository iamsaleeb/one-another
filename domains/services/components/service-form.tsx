"use client";

import {
  FormProvider,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";

// The <form> of a service screen, with what went wrong at the top.
export function ServiceForm<Values extends FieldValues, Context, Output>({
  form,
  onSubmit,
  className = "flex flex-col gap-5",
  children,
}: {
  form: UseFormReturn<Values, Context, Output>;
  onSubmit: React.FormEventHandler;
  className?: string;
  children: React.ReactNode;
}) {
  const { root } = form.formState.errors;
  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className={className}>
        {root && (
          <Alert variant="destructive">
            <AlertDescription>{root.message}</AlertDescription>
          </Alert>
        )}
        {children}
      </form>
    </FormProvider>
  );
}
