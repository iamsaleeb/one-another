"use client";

import { useState, useEffect, useLayoutEffect } from "react";
import { unstable_rethrow, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { cn } from "@/lib/utils";
import { safeRedirectPath } from "@/lib/app-path";
import { StepHeight } from "@/components/step-height";
import { TextLink } from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  CODE_LENGTH,
  requestOtpSchema,
  otpSchema,
  type RequestOtpInput,
  type OtpInput,
} from "../validations/auth";
import { requestOtpAction, verifyOtpAction } from "../actions/auth";

const RESEND_COOLDOWN = 60;

type Step = "email" | "otp";

function intentBannerText(intent: string, label: string): string | null {
  if (intent === "save") return `One step away from saving ${label}`;
  if (intent === "register")
    return `One step away from registering for ${label}`;
  if (intent === "follow") return `One step away from following ${label}`;
  return null;
}

function FormHeading({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm text-balance">{children}</p>
    </div>
  );
}

export function UnifiedAuthForm({
  className,
  intent: intentProp,
  label: labelProp,
  callbackUrl: callbackUrlProp,
  ...props
}: React.ComponentProps<"div"> & {
  intent?: string;
  label?: string;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const searchParamsObj = useSearchParams();
  const intent = intentProp ?? searchParamsObj.get("intent") ?? undefined;
  const label = labelProp ?? searchParamsObj.get("label") ?? undefined;
  const safeCallback = safeRedirectPath(
    callbackUrlProp ?? searchParamsObj.get("callbackUrl")
  );
  const intentText = intent && label ? intentBannerText(intent, label) : null;
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [resendError, setResendError] = useState<string | null>(null);
  // Set by the server when it accepts the test code instead of emailing one.
  const [devCode, setDevCode] = useState<string>();

  const emailForm = useForm<RequestOtpInput>({
    resolver: zodResolver(requestOtpSchema),
    defaultValues: { email: "" },
  });

  const otpForm = useForm<OtpInput>({
    resolver: zodResolver(otpSchema),
    defaultValues: { otp: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const onEmailSubmit = emailForm.handleSubmit(async (data) => {
    const result = await requestOtpAction(data);
    if (result?.error) {
      emailForm.setError("root", { message: result.error });
      return;
    }
    setEmail(data.email);
    setDevCode(result.devCode);
    setCooldown(RESEND_COOLDOWN);
    setStep("otp");
  });

  // From sending a code until it is refused. An accepted one stays busy until
  // the next page loads: the form submits itself on the last digit, and a tap
  // on Verify before the page changes would sign in again.
  const [signingIn, setSigningIn] = useState(false);
  const verifying = otpForm.formState.isSubmitting || signingIn;
  const [accepted, setAccepted] = useState(false);
  const { reset: resetEmailForm } = emailForm;
  const { reset: resetOtpForm } = otpForm;
  // Next keeps a page's state while it is hidden, so signing out and back in
  // would find the form still busy.
  useLayoutEffect(() => () => setSigningIn(false), []);
  // It would also find the last person's email and code step. Someone who left
  // before signing in, say to fetch their code, keeps their place.
  useLayoutEffect(() => {
    if (!accepted) return;
    return () => {
      setAccepted(false);
      setStep("email");
      setEmail("");
      setDevCode(undefined);
      setCooldown(0);
      setResendError(null);
      resetEmailForm();
      resetOtpForm();
    };
  }, [accepted, resetEmailForm, resetOtpForm]);

  const onOtpSubmit = otpForm.handleSubmit(async (data) => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      const result = await verifyOtpAction(email, data.otp, safeCallback);
      if (result?.error) {
        setSigningIn(false);
        otpForm.setError("root", { message: result.error });
        otpForm.resetField("otp");
        return;
      }
    } catch (error) {
      // An accepted code arrives here, as the redirect: stay busy for it.
      setAccepted(true);
      unstable_rethrow(error);
      setAccepted(false);
      setSigningIn(false);
      throw error;
    }
    setAccepted(true);
    // Server redirect (NEXT_REDIRECT) normally navigates before reaching here.
    // This fallback handles the rare case where it doesn't.
    router.push(safeCallback);
  });

  const handleResend = async () => {
    setResendError(null);
    const result = await requestOtpAction({ email });
    if (result?.error) {
      setResendError(result.error);
    } else {
      setCooldown(RESEND_COOLDOWN);
      otpForm.resetField("otp");
    }
  };

  const handleBack = () => {
    setStep("email");
    otpForm.reset();
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      {intentText && (
        <Alert>
          <AlertDescription className="text-center font-medium">
            {intentText}
          </AlertDescription>
        </Alert>
      )}
      <StepHeight step={step}>
        <div className="flex flex-col gap-6">
          {step === "email" ? (
            <>
              <FormHeading title="Welcome">
                Sign in or create your account
              </FormHeading>
              <FormProvider {...emailForm}>
                <form onSubmit={onEmailSubmit} noValidate>
                  <div className="grid gap-6">
                    {emailForm.formState.errors.root && (
                      <Alert variant="destructive">
                        <AlertDescription>
                          {emailForm.formState.errors.root.message}
                        </AlertDescription>
                      </Alert>
                    )}
                    <Controller
                      control={emailForm.control}
                      name="email"
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                          <Input
                            id={field.name}
                            aria-invalid={fieldState.invalid}
                            type="email"
                            inputSize="lg"
                            placeholder="you@example.com"
                            disabled={emailForm.formState.isSubmitting}
                            autoComplete="email"
                            {...field}
                          />
                          <FieldError errors={[fieldState.error]} />
                        </Field>
                      )}
                    />
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={emailForm.formState.isSubmitting}
                    >
                      {emailForm.formState.isSubmitting && <Spinner />}
                      {emailForm.formState.isSubmitting
                        ? "Sending code..."
                        : "Continue"}
                    </Button>
                  </div>
                </form>
              </FormProvider>
            </>
          ) : (
            <>
              <FormHeading title="Check your email">
                We sent an {CODE_LENGTH}-digit code to{" "}
                <span className="text-foreground font-medium">{email}</span>.
                Enter it below to continue.
              </FormHeading>
              <FormProvider {...otpForm}>
                <form onSubmit={onOtpSubmit}>
                  <div className="grid gap-6">
                    {otpForm.formState.errors.root && (
                      <Alert variant="destructive">
                        <AlertDescription>
                          {otpForm.formState.errors.root.message}
                        </AlertDescription>
                      </Alert>
                    )}
                    {resendError && (
                      <Alert variant="destructive">
                        <AlertDescription>{resendError}</AlertDescription>
                      </Alert>
                    )}
                    <Controller
                      control={otpForm.control}
                      name="otp"
                      render={({ field, fieldState }) => (
                        <Field
                          data-invalid={fieldState.invalid}
                          className="items-center gap-2 [&>*]:w-auto"
                        >
                          <InputOTP
                            id={field.name}
                            aria-invalid={fieldState.invalid}
                            maxLength={CODE_LENGTH}
                            pattern={REGEXP_ONLY_DIGITS}
                            disabled={verifying}
                            onComplete={() => onOtpSubmit()}
                            {...field}
                          >
                            <InputOTPGroup>
                              <InputOTPSlot index={0} />
                              <InputOTPSlot index={1} />
                              <InputOTPSlot index={2} />
                              <InputOTPSlot index={3} />
                            </InputOTPGroup>
                            <InputOTPSeparator />
                            <InputOTPGroup>
                              <InputOTPSlot index={4} />
                              <InputOTPSlot index={5} />
                              <InputOTPSlot index={6} />
                              <InputOTPSlot index={7} />
                            </InputOTPGroup>
                          </InputOTP>
                          <FieldError errors={[fieldState.error]} />
                        </Field>
                      )}
                    />
                    {devCode && (
                      <Alert>
                        <AlertDescription className="text-center text-sm">
                          Dev environment — use code{" "}
                          <span className="font-mono font-bold">{devCode}</span>
                        </AlertDescription>
                      </Alert>
                    )}
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={verifying}
                    >
                      {verifying && <Spinner />}
                      {verifying ? "Verifying..." : "Verify"}
                    </Button>
                    <div className="text-muted-foreground text-center text-sm">
                      Didn&apos;t receive a code?{" "}
                      <Button
                        type="button"
                        variant="link"
                        size="inline"
                        onClick={handleResend}
                        disabled={cooldown > 0}
                        className="text-muted-foreground hover:text-primary underline"
                      >
                        {cooldown > 0
                          ? `Resend in ${cooldown}s`
                          : "Resend code"}
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      size="inline"
                      onClick={handleBack}
                      className="text-muted-foreground hover:text-primary underline"
                    >
                      Use a different email
                    </Button>
                  </div>
                </form>
              </FormProvider>
            </>
          )}
        </div>
      </StepHeight>
      <div className="text-center">
        <Button variant="link" size="sm" asChild>
          <Link href={safeCallback}>Continue browsing as guest</Link>
        </Button>
      </div>
      <div className="text-muted-foreground flex flex-col items-center gap-2 text-xs">
        <p>By continuing, you agree to our</p>
        {/* Apart, so each has a tap area of its own. */}
        <div className="flex gap-6">
          <TextLink variant="subtle" href="/terms" target="_blank">
            Terms of Service
          </TextLink>
          <TextLink variant="subtle" href="/privacy" target="_blank">
            Privacy Policy
          </TextLink>
        </div>
      </div>
    </div>
  );
}
