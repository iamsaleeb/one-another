"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import {
  registerEventAction,
  unattendEventAction,
} from "@/domains/events/actions/attendance";
import {
  registrationFormSchema,
  type RegistrationFormValues,
} from "@/domains/events/validations/event";
import {
  collectsAnything,
  registrationFormValues,
  registrationSteps,
  registrationSummary,
  stepProblem,
  type Collects,
  type StoredRegistration,
} from "@/domains/events/registration/rules";
import { formatDayLabel } from "@/lib/datetime";
import { QuestionsForm } from "./questions-form";

interface RegistrationDrawerProps {
  eventId: string;
  eventTitle: string;
  collects: Collects;
  // The user's own, or null to make a new one.
  registration: StoredRegistration | null;
  userName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Shows the registration as made (or cancelled) before the server answers.
  // Called inside this drawer's transitions, so it can be a useOptimistic
  // setter: the server's value takes over when the transition ends.
  onOptimisticRegistered?: (registered: boolean) => void;
}

function abbreviateName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export function RegistrationDrawer({
  eventId,
  eventTitle,
  collects,
  registration,
  userName,
  open,
  onOpenChange,
  onOptimisticRegistered,
}: RegistrationDrawerProps) {
  const isRegistered = registration !== null;
  const { days, questions } = collects;
  const steps = registrationSteps(collects);

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationFormSchema),
    defaultValues: registrationFormValues(collects, registration),
  });

  const [stepIndex, setStepIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const showSummary = isRegistered && !isEditing;
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [unattendPending, startUnattendTransition] = useTransition();

  // Clamped, in case questions are removed while the drawer is open.
  const currentIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[currentIndex];
  const isLastStep = currentIndex === steps.length - 1;
  const questionIndex =
    step.kind === "question" ? questions.indexOf(step.question) : -1;
  const selectedDays = useWatch({
    control: form.control,
    name: "selectedDays",
  });
  const needsDay =
    step.kind === "details" &&
    days.length > 0 &&
    !days.some((d) => selectedDays?.includes(d));

  const summary = registration
    ? registrationSummary(collects, registration)
    : [];

  // Back to the first step, filled with what is stored now.
  function startOver() {
    form.reset(registrationFormValues(collects, registration));
    setStepIndex(0);
    setServerError(null);
  }

  function handleEdit() {
    startOver();
    setIsEditing(true);
  }

  function handleOpenChange(isOpen: boolean) {
    if (!isOpen) {
      startOver();
      setIsEditing(false);
    }
    onOpenChange(isOpen);
  }

  function getSubmitLabel() {
    if (isPending) return isRegistered ? "Saving..." : "Registering...";
    return isRegistered ? "Save changes" : "Register";
  }

  // Moves on, or saves from the last step, once this step is complete.
  async function handleContinue() {
    form.clearErrors();
    const problem = stepProblem(step, collects, form.getValues());
    if (problem) {
      form.setError(problem.field, { message: problem.message });
      return;
    }
    if (isLastStep) {
      await form.handleSubmit(onSubmit)();
      return;
    }
    // Caught here, as a later step couldn't show them.
    if (
      step.kind === "details" &&
      !(await form.trigger(["phone", "notes", "selectedDays"]))
    )
      return;
    setStepIndex(currentIndex + 1);
  }

  function handleBack() {
    form.clearErrors();
    setStepIndex(currentIndex - 1);
  }

  function handleUnregister() {
    // Outside the transition: state set inside an async one waits for it.
    handleOpenChange(false);
    startUnattendTransition(async () => {
      onOptimisticRegistered?.(false);
      const result = await unattendEventAction(eventId);
      if (result.error) toast.error(result.error);
    });
  }

  function onSubmit(data: RegistrationFormValues) {
    setServerError(null);
    // A new registration closes the drawer at once and shows as made. Changes
    // to an existing one wait in the drawer: there is nothing to show early.
    const isNew = !isRegistered;
    // Outside the transition: state set inside an async one waits for it.
    // Not handleOpenChange: that resets the answers, needed if it fails.
    if (isNew) onOpenChange(false);
    startTransition(async () => {
      if (isNew) onOptimisticRegistered?.(true);
      const result = await registerEventAction(eventId, data);
      if (result.error) {
        setServerError(result.error);
        setStepIndex(0);
        // Back to the form, answers intact, with the error showing.
        if (isNew) onOpenChange(true);
      } else {
        handleOpenChange(false);
      }
    });
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} direction="bottom">
      <DrawerContent>
        <DrawerHeader className="shrink-0 px-4 pt-4 pb-2">
          <DrawerTitle className="text-base">
            {isRegistered ? "Your Registration" : `Register for ${eventTitle}`}
          </DrawerTitle>

          <DrawerDescription
            className={cn("text-xs", showSummary && "sr-only")}
          >
            {showSummary
              ? `You're registered for ${eventTitle}`
              : `Registering as ${abbreviateName(userName)}`}
          </DrawerDescription>

          {!showSummary && step.kind === "question" && (
            <div className="mt-2 flex items-center gap-1.5">
              {questions.map((q, i) => (
                <span
                  key={q.id}
                  className={`size-1.5 rounded-full transition-colors ${
                    i <= questionIndex ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
              <span className="text-muted-foreground ml-1 text-xs">
                Question {questionIndex + 1} of {questions.length}
              </span>
            </div>
          )}
        </DrawerHeader>

        {showSummary ? (
          <>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2">
              <div className="flex items-center gap-2">
                <div className="bg-primary/10 flex size-8 shrink-0 items-center justify-center rounded-full">
                  <Check className="text-primary size-4" />
                </div>
                <p className="text-sm font-medium">
                  You&apos;re registered for {eventTitle}
                </p>
              </div>

              {summary.length > 0 && (
                <div className="flex flex-col gap-3 rounded-xl border px-4 py-3">
                  {summary.map(({ key, label, value }) => (
                    <div key={key} className="flex flex-col gap-0.5">
                      <p className="text-muted-foreground text-xs">{label}</p>
                      <p className="text-sm break-words whitespace-pre-line">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DrawerFooter className="shrink-0">
              {collectsAnything(collects) && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleEdit}
                >
                  Edit registration
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleUnregister}
                disabled={unattendPending}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 w-full text-xs"
              >
                {unattendPending && <Spinner className="size-3.5" />}
                {unattendPending ? "Cancelling..." : "Cancel registration"}
              </Button>
            </DrawerFooter>
          </>
        ) : (
          <>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2">
              {serverError && (
                <Alert variant="destructive">
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              {step.kind === "details" && (
                <FieldGroup className="gap-4">
                  {days.length > 0 && (
                    <Controller
                      control={form.control}
                      name="selectedDays"
                      render={({ field, fieldState }) => (
                        <FieldSet data-invalid={fieldState.invalid}>
                          <FieldLegend variant="label">
                            Which days will you attend?
                          </FieldLegend>
                          <FieldGroup
                            data-slot="checkbox-group"
                            className="rounded-xl border px-3 py-3"
                          >
                            {days.map((day) => (
                              <Field key={day} orientation="horizontal">
                                <Checkbox
                                  id={`day-${day}`}
                                  checked={(field.value ?? []).includes(day)}
                                  onCheckedChange={(checked) => {
                                    const current = field.value ?? [];
                                    field.onChange(
                                      checked
                                        ? [...current, day]
                                        : current.filter((d) => d !== day)
                                    );
                                  }}
                                  disabled={isPending}
                                />
                                <FieldLabel
                                  htmlFor={`day-${day}`}
                                  className="font-normal"
                                >
                                  {formatDayLabel(day)}
                                </FieldLabel>
                              </Field>
                            ))}
                          </FieldGroup>
                          <FieldError errors={[fieldState.error]} />
                        </FieldSet>
                      )}
                    />
                  )}

                  {collects.phone && (
                    <Controller
                      control={form.control}
                      name="phone"
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor="phone">Phone number</FieldLabel>
                          <Input
                            id="phone"
                            {...field}
                            aria-invalid={fieldState.invalid}
                            type="tel"
                            placeholder="+61 491 570 006"
                            disabled={isPending}
                          />
                          <FieldError errors={[fieldState.error]} />
                        </Field>
                      )}
                    />
                  )}

                  {collects.notes && (
                    <Controller
                      control={form.control}
                      name="notes"
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor="notes">
                            Dietary / accessibility needs
                          </FieldLabel>
                          <Textarea
                            id="notes"
                            {...field}
                            aria-invalid={fieldState.invalid}
                            rows={3}
                            placeholder="Let us know if you have any requirements..."
                            disabled={isPending}
                          />
                          <FieldError errors={[fieldState.error]} />
                        </Field>
                      )}
                    />
                  )}
                </FieldGroup>
              )}

              {step.kind === "question" && (
                <QuestionsForm
                  questions={questions}
                  control={form.control}
                  activeIndex={questionIndex}
                  disabled={isPending}
                />
              )}
            </div>

            <DrawerFooter className="shrink-0">
              <div className="flex gap-2">
                {currentIndex > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                    disabled={isPending}
                    className="flex-1"
                  >
                    Back
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={handleContinue}
                  disabled={isPending || needsDay}
                  className="flex-1"
                >
                  {isPending && <Spinner />}
                  {isLastStep ? getSubmitLabel() : "Continue"}
                </Button>
              </div>
              {needsDay && (
                <p className="text-muted-foreground text-center text-xs">
                  Select at least one day to continue.
                </p>
              )}
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
