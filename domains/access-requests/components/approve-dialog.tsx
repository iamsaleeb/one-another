"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ResourceType } from "@prisma/client";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ALL_ROLES,
  ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  lowestRole,
} from "@/domains/roles/lib/roles";
import { reviewRequestAction } from "@/domains/access-requests/actions/requests";

const FormSchema = z.object({ role: z.enum(ALL_ROLES) });
type FormValues = z.infer<typeof FormSchema>;

interface Props {
  requestId: string;
  resourceType: ResourceType;
  disabled: boolean;
  onApproved: () => void;
}

// Approving asks which role to give: the resource's lowest unless the
// reviewer picks a higher one.
export function ApproveDialog({
  requestId,
  resourceType,
  disabled,
  onApproved,
}: Props) {
  const [open, setOpen] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { role: lowestRole(resourceType) },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ role }) => {
    const result = await reviewRequestAction({
      requestId,
      decision: "APPROVED",
      role,
    });
    if (result.error) {
      form.setError("root.serverError", { message: result.error });
      return;
    }
    setOpen(false);
    onApproved();
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button className="flex-1" disabled={disabled}>
          Approve
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Approve request?</AlertDialogTitle>
            <AlertDialogDescription>
              Choose what they can do. You can revoke it later.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label" className="sr-only">
                  Role
                </FieldLegend>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isSubmitting}
                  className="flex flex-col gap-2"
                >
                  {ROLES[resourceType].map((role) => (
                    <Field
                      key={role}
                      orientation="horizontal"
                      className="min-h-[44px]"
                    >
                      <RadioGroupItem value={role} id={`role-${role}`} />
                      <FieldContent>
                        <FieldLabel htmlFor={`role-${role}`}>
                          {ROLE_LABELS[role]}
                        </FieldLabel>
                        <FieldDescription>
                          {ROLE_DESCRIPTIONS[role]}
                        </FieldDescription>
                      </FieldContent>
                    </Field>
                  ))}
                </RadioGroup>
              </FieldSet>
            )}
          />

          {form.formState.errors.root?.serverError && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {form.formState.errors.root.serverError.message}
              </AlertDescription>
            </Alert>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>
              Cancel
            </AlertDialogCancel>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              {isSubmitting ? "Saving…" : "Approve"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
