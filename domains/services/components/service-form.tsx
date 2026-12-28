"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  FormProvider,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STALE } from "./use-save-service";

// The <form> of a service screen, with what went wrong at the top. Nothing in it
// can be changed while it saves.
export function ServiceForm<Values extends FieldValues, Context, Output>({
  form,
  onSubmit,
  className = "flex flex-col gap-5",
  children,
}: {
  form: UseFormReturn<Values, Context, Output>;
  onSubmit: React.SubmitEventHandler;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { errors, isSubmitting } = form.formState;
  const { root } = errors;
  const alert = useRef<HTMLDivElement>(null);
  // The button that saves can be far below, and out of sight of it.
  useEffect(() => {
    if (root) alert.current?.focus();
  }, [root]);

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <fieldset disabled={isSubmitting} className={cn("min-w-0", className)}>
          {root && (
            <Alert
              ref={alert}
              tabIndex={-1}
              variant="destructive"
              className="scroll-mt-24"
            >
              <AlertDescription>
                {root.message}
                {root.type === STALE && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => router.refresh()}
                  >
                    Reload
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
          {children}
        </fieldset>
      </form>
    </FormProvider>
  );
}
