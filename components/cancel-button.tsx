"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/lib/types/action";
import { cancelSchema, type CancelInput } from "@/lib/validations/cancel";

interface CancelButtonProps {
  // What is being called off, as its buttons name it.
  what: "event" | "series";
  description: string;
  // A server action that redirects on success.
  action: (data: CancelInput) => Promise<ActionResult>;
}

// An icon button that asks for a reason before calling something off.
export function CancelButton({ what, description, action }: CancelButtonProps) {
  const [open, setOpen] = useState(false);
  const form = useForm<CancelInput>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    const result = await action(data);
    const message = result.error ?? result.fieldErrors?.reason?.[0];
    if (message) form.setError("reason", { message });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) form.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="destructive-outline"
          size="icon"
          aria-label={`Cancel ${what}`}
        >
          <Ban />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel {what}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Controller
            control={form.control}
            name="reason"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="cancel-reason" className="sr-only">
                  Reason
                </FieldLabel>
                <Textarea
                  id="cancel-reason"
                  aria-invalid={fieldState.invalid}
                  placeholder="Reason for cancellation…"
                  rows={3}
                  disabled={isSubmitting}
                  {...field}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSubmitting}>
                Keep {what}
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              Cancel {what}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
