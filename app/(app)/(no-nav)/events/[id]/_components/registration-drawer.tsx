"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch, Controller, type Path } from "react-hook-form";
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
  FieldTitle,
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
  QuestionType,
  type Question,
} from "@/domains/events/questions/validations";
import { formatDayLabel } from "@/lib/datetime";
import { QuestionsForm } from "./questions-form";
import { Card, CardContent } from "@/components/ui/card";

interface RegistrationDrawerProps {
  eventId: string;
  eventTitle: string;
  isRegistered: boolean;
  userName: string;
  collectPhone: boolean;
  collectNotes: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Shows the registration as made (or cancelled) before the server answers.
  // Called inside this drawer's transitions, so it can be a useOptimistic
  // setter: the server's value takes over when the transition ends.
  onOptimisticRegistered?: (registered: boolean) => void;
  // The days an Event open to partial days can be attended; empty otherwise.
  partialDays: string[];
  questions?: Question[];
  existingResponses?: Record<
    string,
    { answer: string | null; fileUrl: string | null }
  >;
  existingSelectedDays?: string[];
}

function abbreviateName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function buildDefaultResponses(
  questions: Question[],
  existing:
    | Record<string, { answer: string | null; fileUrl: string | null }>
    | undefined
): RegistrationFormValues["responses"] {
  if (!questions.length) return {};
  const out: RegistrationFormValues["responses"] = {};
  for (const q of questions) {
    const prev = existing?.[q.id];
    out[q.id] = {
      answer: prev?.answer ?? null,
      fileUrl: prev?.fileUrl ?? null,
    };
  }
  return out;
}

function getDefaultValues(
  questions: Question[],
  existingResponses:
    | Record<string, { answer: string | null; fileUrl: string | null }>
    | undefined,
  allDays: string[],
  existingSelectedDays: string[] | undefined
): RegistrationFormValues {
  return {
    phone: "",
    notes: "",
    selectedDays: existingSelectedDays ?? allDays,
    responses: buildDefaultResponses(questions, existingResponses),
  };
}

function getDisplayAnswer(
  q: Question,
  resp: { answer: string | null; fileUrl: string | null } | undefined
): string | null {
  if (!resp) return null;
  if (q.type === QuestionType.FILE_UPLOAD)
    return resp.fileUrl ? "File uploaded" : null;
  if (q.type === QuestionType.YES_NO) {
    if (resp.answer === null || resp.answer === undefined) return null;
    return resp.answer === "true" ? "Yes" : "No";
  }
  return resp.answer || null;
}

export function RegistrationDrawer({
  eventId,
  eventTitle,
  isRegistered,
  userName,
  collectPhone,
  collectNotes,
  open,
  onOpenChange,
  onOptimisticRegistered,
  partialDays,
  questions,
  existingResponses,
  existingSelectedDays,
}: RegistrationDrawerProps) {
  const safeQuestions = questions ?? [];

  const showPartialDays = partialDays.length > 0;
  const allDays = partialDays;

  const hasQuestions = safeQuestions.length > 0;
  const hasOptionalFields = collectPhone || collectNotes || showPartialDays;
  const skipDetailsStep = !hasOptionalFields && hasQuestions;

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationFormSchema),
    defaultValues: getDefaultValues(
      safeQuestions,
      existingResponses,
      allDays,
      existingSelectedDays
    ),
  });

  const [step, setStep] = useState<"details" | number>(
    skipDetailsStep ? 0 : "details"
  );
  const [isEditing, setIsEditing] = useState(false);
  const showSummary = isRegistered && !isEditing;
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [unattendPending, startUnattendTransition] = useTransition();

  const onQuestionStep = typeof step === "number";
  const isLastQuestion = onQuestionStep && step === safeQuestions.length - 1;
  const selectedDays = useWatch({
    control: form.control,
    name: "selectedDays",
  });

  const answeredQuestions = safeQuestions.filter(
    (q) => getDisplayAnswer(q, existingResponses?.[q.id]) !== null
  );

  function handleOpenChange(isOpen: boolean) {
    if (!isOpen) {
      form.reset(
        getDefaultValues(
          safeQuestions,
          existingResponses,
          allDays,
          existingSelectedDays
        )
      );
      setStep(skipDetailsStep ? 0 : "details");
      setIsEditing(false);
      setServerError(null);
    }
    onOpenChange(isOpen);
  }

  function getSubmitLabel() {
    if (isPending) return isRegistered ? "Updating..." : "Registering...";
    return isRegistered ? "Update responses" : "Register";
  }

  function handleNext() {
    if (step === "details") {
      setStep(0);
      return;
    }

    const currentQ = safeQuestions[step as number];
    if (!currentQ) return;

    if (currentQ.required) {
      const responses = form.getValues("responses") ?? {};
      const response = responses[currentQ.id];
      const hasValue =
        currentQ.type === QuestionType.FILE_UPLOAD
          ? !!response?.fileUrl
          : !!response?.answer?.trim();

      if (!hasValue) {
        const fieldName = (
          currentQ.type === QuestionType.FILE_UPLOAD
            ? `responses.${currentQ.id}.fileUrl`
            : `responses.${currentQ.id}.answer`
        ) as Path<RegistrationFormValues>;
        form.setError(fieldName, {
          type: "required",
          message: "This field is required.",
        });
        return;
      }
    }

    form.clearErrors();
    setStep((s) => (s as number) + 1);
  }

  function handleBack() {
    form.clearErrors();
    setStep((s) => ((s as number) > 0 ? (s as number) - 1 : "details"));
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
        setStep(skipDetailsStep ? 0 : "details");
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

          {!showSummary && onQuestionStep && hasQuestions && (
            <div className="mt-2 flex items-center gap-1.5">
              {safeQuestions.map((q, i) => (
                <span
                  key={q.id}
                  className={`size-1.5 rounded-full transition-colors ${
                    i <= (step as number) ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
              <span className="text-muted-foreground ml-1 text-xs">
                Question {(step as number) + 1} of {safeQuestions.length}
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

              {answeredQuestions.length > 0 && (
                <Card variant="outline" size="sm">
                  <CardContent className="flex flex-col gap-3">
                    {answeredQuestions.map((q) => (
                      <div key={q.id} className="flex flex-col gap-0.5">
                        <p className="text-muted-foreground text-xs">
                          {q.label}
                        </p>
                        <p className="text-sm">
                          {getDisplayAnswer(q, existingResponses?.[q.id])}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            <DrawerFooter className="shrink-0">
              {hasQuestions && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setIsEditing(true)}
                >
                  Update responses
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

              {!onQuestionStep && (
                <FieldGroup className="gap-4">
                  {showPartialDays && allDays.length > 0 && (
                    <Controller
                      control={form.control}
                      name="selectedDays"
                      render={({ field, fieldState }) => (
                        <FieldSet data-invalid={fieldState.invalid}>
                          <FieldLegend variant="label">
                            Which days will you attend?
                          </FieldLegend>
                          <FieldGroup data-slot="checkbox-group">
                            {allDays.map((day) => (
                              <FieldLabel key={day} htmlFor={`day-${day}`}>
                                <Field orientation="horizontal">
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
                                  <FieldTitle>{formatDayLabel(day)}</FieldTitle>
                                </Field>
                              </FieldLabel>
                            ))}
                          </FieldGroup>
                          <FieldError errors={[fieldState.error]} />
                        </FieldSet>
                      )}
                    />
                  )}

                  {collectPhone && (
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

                  {collectNotes && (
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

              {onQuestionStep && hasQuestions && (
                <QuestionsForm
                  questions={safeQuestions}
                  control={form.control}
                  activeIndex={step as number}
                  disabled={isPending}
                />
              )}
            </div>

            <DrawerFooter className="shrink-0">
              {!onQuestionStep && (
                <>
                  {hasQuestions ? (
                    <Button
                      type="button"
                      onClick={handleNext}
                      disabled={
                        isPending ||
                        (showPartialDays && (selectedDays ?? []).length === 0)
                      }
                      className="w-full"
                    >
                      {isPending && <Spinner />}
                      Continue
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => form.handleSubmit(onSubmit)()}
                      disabled={isPending}
                      className="w-full"
                    >
                      {isPending && <Spinner />}
                      {getSubmitLabel()}
                    </Button>
                  )}
                  {showPartialDays && (selectedDays ?? []).length === 0 && (
                    <p className="text-muted-foreground text-center text-xs">
                      Select at least one day to continue.
                    </p>
                  )}
                </>
              )}

              {onQuestionStep && (
                <div className="flex gap-2">
                  {(step > 0 || !skipDetailsStep) && (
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
                  {isLastQuestion ? (
                    <Button
                      type="button"
                      onClick={() => form.handleSubmit(onSubmit)()}
                      disabled={isPending}
                      className="flex-1"
                    >
                      {isPending && <Spinner />}
                      {getSubmitLabel()}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleNext}
                      disabled={isPending}
                      className="flex-1"
                    >
                      Next
                    </Button>
                  )}
                </div>
              )}
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
