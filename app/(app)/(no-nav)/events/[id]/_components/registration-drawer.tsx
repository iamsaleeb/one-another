"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch, Controller, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { unreached } from "@/lib/unreached";
import { Check } from "@/components/animate-ui/icons/check";
import { ChoiceCard } from "@/components/choice-card";
import { SectionLabel } from "@/components/section-label";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import {
  Drawer,
  DrawerBody,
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
import { offerPush } from "@/domains/notifications/lib/push-permission";
import {
  registrationFormSchema,
  type RegistrationFormValues,
} from "@/domains/events/validations/event";
import {
  collectsAnything,
  registrationFormValues,
  registrationSteps,
  registrationSummary,
  stepProblems,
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
  // Fills in the phone number of a new registration.
  profilePhone?: string | null;
  // False once the Event is cancelled: then it can only be left.
  canEdit: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Shows the registration as made (or cancelled) before the server answers.
  // Called inside this drawer's transitions, so it can be a useOptimistic
  // setter: the server's value takes over when the transition ends.
  onOptimisticRegistered?: (registered: boolean) => void;
}

function abbreviateName(name: string): string {
  const [first = name, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0)}.` : first;
}

export function RegistrationDrawer({
  eventId,
  eventTitle,
  collects,
  registration,
  userName,
  profilePhone,
  canEdit,
  open,
  onOpenChange,
  onOptimisticRegistered,
}: RegistrationDrawerProps) {
  const isRegistered = registration !== null;
  const { days } = collects;
  const steps = registrationSteps(collects);

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationFormSchema),
    defaultValues: registrationFormValues(collects, registration, profilePhone),
  });

  // handleContinue sets these errors by hand, so the form doesn't recheck them:
  // an answer's error goes once the answer changes.
  const { subscribe, clearErrors } = form;
  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ name }) => {
          if (name) clearErrors(name as FieldPath<RegistrationFormValues>);
        },
      }),
    [subscribe, clearErrors]
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const showSummary = isRegistered && !isEditing;
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [unattendPending, startUnattendTransition] = useTransition();

  // Clamped, in case questions are removed while the drawer is open.
  const currentIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[currentIndex] ?? steps[0];
  const isLastStep = currentIndex === steps.length - 1;
  const selectedDays = useWatch({
    control: form.control,
    name: "selectedDays",
  });
  const needsDay =
    step.kind === "days" && !days.some((d) => selectedDays?.includes(d));

  const summary = registration
    ? registrationSummary(collects, registration)
    : [];

  // Back to the first step, filled with what is stored now.
  function startOver() {
    form.reset(registrationFormValues(collects, registration, profilePhone));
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
    const problems = stepProblems(step, collects, form.getValues());
    if (problems.length > 0) {
      problems.forEach(({ field, message }) =>
        form.setError(field, { message })
      );
      return;
    }
    if (isLastStep) {
      await form.handleSubmit(onSubmit)();
      return;
    }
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
      const result = await unattendEventAction(eventId).catch(unreached);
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
      const result = await registerEventAction(eventId, data).catch(unreached);
      if (result.error) {
        setServerError(result.error);
        setStepIndex(0);
        // Back to the form, answers intact, with the error showing.
        if (isNew) onOpenChange(true);
      } else {
        handleOpenChange(false);
        if (isNew) offerPush();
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

          {!showSummary && steps.length > 1 && (
            <div className="mt-2 flex items-center gap-1.5">
              {steps.map((s, i) => (
                <span
                  key={s.kind === "days" ? "days" : s.questions[0]?.id}
                  className={`size-1.5 rounded-full transition-colors ${
                    i <= currentIndex ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
              <span className="text-muted-foreground ml-1 text-xs">
                Step {currentIndex + 1} of {steps.length}
              </span>
            </div>
          )}
        </DrawerHeader>

        {showSummary ? (
          <>
            <DrawerBody>
              <div className="flex items-center gap-2">
                <div className="bg-primary/10 flex size-8 shrink-0 items-center justify-center rounded-full">
                  <Check className="text-primary size-4" animate />
                </div>
                <p className="text-sm font-medium">
                  You&apos;re registered for {eventTitle}
                </p>
              </div>

              {summary.length > 0 && (
                <Card variant="outline" size="compact">
                  {summary.map(({ key, label, value }) => (
                    <div key={key} className="flex flex-col gap-0.5">
                      <SectionLabel>{label}</SectionLabel>
                      <p className="text-sm break-words whitespace-pre-line">
                        {value}
                      </p>
                    </div>
                  ))}
                </Card>
              )}
            </DrawerBody>

            <DrawerFooter className="shrink-0">
              {canEdit && collectsAnything(collects) && (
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
                variant="destructive-outline"
                onClick={handleUnregister}
                disabled={unattendPending}
                className="w-full"
              >
                {unattendPending && <Spinner />}
                {unattendPending ? "Cancelling..." : "Cancel registration"}
              </Button>
            </DrawerFooter>
          </>
        ) : (
          <>
            <DrawerBody>
              {serverError && (
                <Alert variant="destructive">
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              {step.kind === "days" && (
                <FieldGroup className="gap-4">
                  <Controller
                    control={form.control}
                    name="selectedDays"
                    render={({ field, fieldState }) => (
                      <FieldSet data-invalid={fieldState.invalid}>
                        <FieldLegend variant="label">
                          Which days will you attend?
                        </FieldLegend>
                        <FieldGroup data-slot="checkbox-group">
                          {days.map((day) => (
                            <ChoiceCard
                              key={day}
                              id={`day-${day}`}
                              title={formatDayLabel(day)}
                              disabled={isPending}
                            >
                              {(control) => (
                                <Checkbox
                                  {...control}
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
                              )}
                            </ChoiceCard>
                          ))}
                        </FieldGroup>
                        <FieldError errors={[fieldState.error]} />
                      </FieldSet>
                    )}
                  />
                </FieldGroup>
              )}

              {step.kind === "questions" && (
                <QuestionsForm
                  questions={step.questions}
                  control={form.control}
                  disabled={isPending}
                />
              )}
            </DrawerBody>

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
