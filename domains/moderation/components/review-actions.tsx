"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert } from "lucide-react";
import { TextLink } from "@/components/text-link";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  dismissReportsAction,
  markReportsHandledAction,
  removeReportedAction,
  restoreRemovedAction,
  type ModerationActionState,
} from "@/domains/moderation/actions/reports";
import {
  reportHref,
  type ReportTarget,
} from "@/domains/moderation/lib/targets";
import {
  removalFormSchema,
  type RemovalFormValues,
} from "@/domains/moderation/validations/reports";

interface Props {
  target: ReportTarget;
  // Whether any of its reports still waits.
  hasOpen: boolean;
  // Whether it is still there: a Series or an Organiser may have been deleted.
  exists: boolean;
  removed: boolean;
  // The removed Series an Event is a session of, which hides it too.
  inRemovedSeries: string | null;
}

// What a platform admin can do about a target's reports.
export function ReviewActions({
  target,
  hasOpen,
  exists,
  removed,
  inRemovedSeries,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const removable = target.type === "EVENT" || target.type === "SERIES";
  const canRemove =
    removable && hasOpen && exists && !removed && !inRemovedSeries;
  const canRestore = removable && exists && removed && !inRemovedSeries;

  function run(
    action: (target: ReportTarget) => Promise<ModerationActionState>
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action(target);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {inRemovedSeries && (
        <p className="text-muted-foreground text-sm">
          Its series was removed.{" "}
          <TextLink href={reportHref({ type: "SERIES", id: inRemovedSeries })}>
            Review the series
          </TextLink>
        </p>
      )}

      <div className="flex flex-wrap gap-2 *:flex-1">
        {hasOpen && exists && target.type === "ORGANISER" && (
          <Button asChild variant="outline">
            <Link href={`/organisers/${target.id}/edit`}>Edit</Link>
          </Button>
        )}
        {hasOpen && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => run(dismissReportsAction)}
          >
            Dismiss
          </Button>
        )}
        {hasOpen && exists && !removable && (
          <Button
            disabled={pending}
            onClick={() => run(markReportsHandledAction)}
          >
            Mark handled
          </Button>
        )}
        {canRemove && (
          <RemoveDialog
            target={target}
            disabled={pending}
            onRemoved={() => router.refresh()}
          />
        )}
        {canRestore && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => run(restoreRemovedAction)}
          >
            Restore
          </Button>
        )}
      </div>
    </div>
  );
}

function RemoveDialog({
  target,
  disabled,
  onRemoved,
}: {
  target: ReportTarget;
  disabled: boolean;
  onRemoved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<RemovalFormValues>({
    resolver: zodResolver(removalFormSchema),
    defaultValues: { reason: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const isEvent = target.type === "EVENT";

  const onSubmit = form.handleSubmit(async ({ reason }) => {
    const result = await removeReportedAction({ target, reason });
    if (result.error) {
      form.setError("root.serverError", { message: result.error });
      return;
    }
    setOpen(false);
    onRemoved();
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
        <Button variant="destructive" disabled={disabled}>
          Remove
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEvent ? "Remove this event?" : "Remove this series?"}
          </DialogTitle>
          <DialogDescription>
            {isEvent
              ? "Those who run it will see this reason. People attending are not told: cancel the event first if they need to know."
              : "Those who run it will see this reason. People following it are not told."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Controller
            control={form.control}
            name="reason"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="removal-reason">Reason</FieldLabel>
                <Textarea
                  id="removal-reason"
                  aria-invalid={fieldState.invalid}
                  rows={3}
                  disabled={isSubmitting}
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
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              Remove
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
