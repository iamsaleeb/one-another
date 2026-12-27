"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ReportReason } from "@prisma/client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { ChoiceCard } from "@/components/choice-card";
import { EmptyState } from "@/components/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { submitReportAction } from "@/domains/moderation/actions/reports";
import {
  REASON_LABELS,
  type ReportTarget,
} from "@/domains/moderation/lib/targets";
import {
  reportFormSchema,
  type ReportFormInput,
} from "@/domains/moderation/validations/reports";
import type { AccessResource } from "@/domains/roles/lib/roles";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ReportTarget;
  // Where a person was seen. Needed for a person, unused for anything else.
  seenOn?: AccessResource;
  name: string;
}

const REASONS = Object.entries(REASON_LABELS) as Array<[ReportReason, string]>;

export function ReportDrawer({
  open,
  onOpenChange,
  target,
  seenOn,
  name,
}: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Report</DrawerTitle>
          <DrawerDescription>{name}</DrawerDescription>
        </DrawerHeader>
        {/* Unmounted with the drawer, so it opens blank each time. */}
        <ReportForm target={target} seenOn={seenOn} />
      </DrawerContent>
    </Drawer>
  );
}

function ReportForm({ target, seenOn }: Pick<Props, "target" | "seenOn">) {
  const [sent, setSent] = useState(false);
  const form = useForm<ReportFormInput>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: { note: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await submitReportAction({ target, seenOn, ...values });
    if (result.error)
      form.setError("root.serverError", { message: result.error });
    else setSent(true);
  });

  if (sent)
    return (
      <>
        <DrawerBody>
          <EmptyState
            icon={<CircleCheck />}
            title="Thanks. We'll review this."
          />
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline">Close</Button>
          </DrawerClose>
        </DrawerFooter>
      </>
    );

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <DrawerBody className="gap-4">
        <Controller
          control={form.control}
          name="reason"
          render={({ field, fieldState }) => (
            <FieldSet data-invalid={fieldState.invalid || undefined}>
              <FieldLegend variant="label">What is wrong?</FieldLegend>
              {/* Above the choices, as below them it is scrolled out of view. */}
              <FieldError errors={[fieldState.error]} />
              <RadioGroup
                // Never undefined, which would leave it uncontrolled.
                value={field.value ?? ""}
                onValueChange={field.onChange}
                disabled={isSubmitting}
                className="flex flex-col gap-2"
              >
                {REASONS.map(([reason, label]) => (
                  <ChoiceCard
                    key={reason}
                    id={`report-${reason}`}
                    title={label}
                    invalid={fieldState.invalid}
                  >
                    {(control) => (
                      <RadioGroupItem
                        value={reason}
                        aria-invalid={fieldState.invalid}
                        {...control}
                      />
                    )}
                  </ChoiceCard>
                ))}
              </RadioGroup>
            </FieldSet>
          )}
        />

        <Controller
          control={form.control}
          name="note"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="report-note">
                Anything else we should know?
              </FieldLabel>
              <Textarea
                id="report-note"
                aria-invalid={fieldState.invalid}
                className="resize-none"
                rows={3}
                {...field}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        {errors.root?.serverError && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>
              {errors.root.serverError.message}
            </AlertDescription>
          </Alert>
        )}
      </DrawerBody>
      <DrawerFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting ? "Sending…" : "Send report"}
        </Button>
      </DrawerFooter>
    </form>
  );
}
