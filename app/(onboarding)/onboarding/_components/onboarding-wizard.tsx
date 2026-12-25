"use client";

import { Brand } from "@/components/brand";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Controller,
  FormProvider,
  useForm,
  useFormContext,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert } from "lucide-react";

import { safeRedirectPath } from "@/lib/app-path";
import {
  onboardingSchema,
  type OnboardingInput,
} from "@/domains/profile/validations/onboarding";
import { completeOnboardingAction } from "@/domains/profile/actions/onboarding";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DateOfBirthField } from "@/domains/profile/components/date-of-birth-field";
import { PhotoUploadField } from "@/components/photo-upload-field";
import { StepHeight } from "@/components/step-height";
import { WizardProgress } from "@/app/(app)/(no-nav)/events/create/_components/wizard-progress";

const STEPS = [
  { label: "Your name" },
  { label: "Profile photo" },
  { label: "Personal details" },
] as const;

function StepName() {
  const form = useFormContext<OnboardingInput>();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        This is how you&apos;ll appear to other members.
      </p>
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Full name</FieldLabel>
            <Input
              inputSize="lg"
              id={field.name}
              aria-invalid={fieldState.invalid}
              placeholder="Jane Doe"
              autoComplete="name"
              {...field}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </div>
  );
}

function StepPhoto() {
  const form = useFormContext<OnboardingInput>();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Your photo helps those running events recognise you. Only they can see
        it.
      </p>
      <Controller
        control={form.control}
        name="image"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Photo{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </FieldLabel>
            <PhotoUploadField
              id={field.name}
              aria-invalid={fieldState.invalid}
              variant="profile"
              value={field.value}
              onChange={field.onChange}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </div>
  );
}

function StepDetails() {
  const form = useFormContext<OnboardingInput>();

  return (
    <div className="flex flex-col gap-5">
      <Controller
        control={form.control}
        name="phone"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Phone number{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </FieldLabel>
            <Input
              inputSize="lg"
              id={field.name}
              aria-invalid={fieldState.invalid}
              type="tel"
              placeholder="+61 491 570 006"
              {...field}
            />
            <FieldDescription className="text-xs">
              Only shared with those running an event when you register for it.
            </FieldDescription>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <DateOfBirthField size="lg">
        <FieldDescription className="text-xs">
          Helps us show you age-appropriate events.
        </FieldDescription>
      </DateOfBirthField>
    </div>
  );
}

export function OnboardingWizard({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const safeCallback = safeRedirectPath(callbackUrl);
  const { update } = useSession();
  const [currentStep, setCurrentStep] = useState(0);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const advancingRef = useRef(false);
  const submittingRef = useRef(false);

  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: "",
      phone: "",
      dateOfBirth: undefined,
      image: undefined,
    },
  });

  const handleNext = async () => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setIsAdvancing(true);
    try {
      if (currentStep === 0) {
        const valid = await form.trigger("name");
        if (!valid) return;
      }
      setCurrentStep((s) => Math.min(s + 1, STEPS.length - 1));
    } finally {
      advancingRef.current = false;
      setIsAdvancing(false);
    }
  };

  const handleBack = () => setCurrentStep((s) => Math.max(0, s - 1));

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      // Read once: the fields can still be edited while the save is on its way.
      const values = form.getValues();
      const result = await completeOnboardingAction(values);
      if (result.error) {
        form.setError("root", { message: result.error });
        return;
      }
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, msgs]) =>
          form.setError(field as keyof OnboardingInput, { message: msgs[0] })
        );
        return;
      }
      // The session is what shows the name and photo, so it needs them too.
      await update({
        onboardingCompleted: true,
        name: values.name.trim(),
        image: values.image || null,
      });
      router.push(safeCallback);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return <StepName />;
      case 1:
        return <StepPhoto />;
      case 2:
        return <StepDetails />;
      default:
        return null;
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-10 pb-10">
      <div className="flex flex-col gap-1 text-center">
        <Brand />
        <h1 className="text-2xl font-bold tracking-tight">
          Complete your profile
        </h1>
      </div>

      <WizardProgress
        currentStep={currentStep + 1}
        totalSteps={STEPS.length}
        stepLabel={STEPS[currentStep].label}
      />

      <FormProvider {...form}>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => e.preventDefault()}
        >
          <StepHeight step={currentStep}>{renderStep()}</StepHeight>

          {form.formState.errors.root && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {form.formState.errors.root.message}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            {currentStep > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                size="lg"
                className="flex-1"
              >
                Back
              </Button>
            )}
            {currentStep < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={isAdvancing}
                size="lg"
                className="flex-1"
              >
                {isAdvancing && <Spinner />}
                {isAdvancing ? "Checking..." : "Continue"}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                size="lg"
                className="flex-1"
              >
                {isSubmitting && <Spinner />}
                {isSubmitting ? "Saving..." : "Complete profile"}
              </Button>
            )}
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
