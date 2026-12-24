"use client";

import { useRef, useState } from "react";
import { type Control, Controller } from "react-hook-form";
import { upload } from "@vercel/blob/client";
import { useSession } from "next-auth/react";
import { uploadPathname } from "@/domains/upload/lib/paths";
import { ChoiceCard } from "@/components/choice-card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/validations/limits";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import { cn } from "@/lib/utils";
import { Paperclip, X } from "lucide-react";
import {
  QuestionType,
  type Question,
} from "@/domains/events/questions/validations";
import { type RegistrationFormValues } from "@/domains/events/validations/event";

interface QuestionsFormProps {
  // The questions on this screen.
  questions: Question[];
  control: Control<RegistrationFormValues>;
  disabled?: boolean;
}

interface UploadState {
  uploading: boolean;
  name?: string;
  error?: string;
}

export function QuestionsForm({
  questions,
  control,
  disabled,
}: QuestionsFormProps) {
  const userId = useSession().data?.user?.id;
  const [uploadState, setUploadState] = useState<Record<string, UploadState>>(
    {}
  );
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  async function handleFileSelect(
    questionId: string,
    file: File,
    onChange: (url: string | null) => void
  ) {
    if (file.size > 10 * 1024 * 1024) {
      setUploadState((prev) => ({
        ...prev,
        [questionId]: { uploading: false, error: "File must be 10MB or less." },
      }));
      return;
    }
    setUploadState((prev) => ({ ...prev, [questionId]: { uploading: true } }));
    try {
      if (!userId) throw new Error("Not signed in");
      const blob = await upload(
        uploadPathname("response", userId, file.name),
        file,
        {
          access: "public",
          handleUploadUrl: "/api/upload",
          clientPayload: "response",
        }
      );
      onChange(blob.url);
      setUploadState((prev) => ({
        ...prev,
        [questionId]: { uploading: false, name: file.name },
      }));
    } catch {
      setUploadState((prev) => ({
        ...prev,
        [questionId]: {
          uploading: false,
          error: "Upload failed. Please try again.",
        },
      }));
    }
  }

  const labelClass =
    questions.length === 1 ? "text-xl font-semibold" : "text-sm font-medium";

  return (
    <div className="flex flex-col gap-6">
      {questions.map((q) => {
        return (
          <Field key={q.id}>
            <FieldLabel
              id={`q-${q.id}-label`}
              htmlFor={`q-${q.id}`}
              className={cn("block", labelClass)}
            >
              {q.label}
              {q.required && <span className="text-destructive ml-1">*</span>}
            </FieldLabel>

            {(q.type === QuestionType.SHORT_TEXT ||
              q.type === QuestionType.PHONE) && (
              <Controller
                control={control}
                name={`responses.${q.id}.answer`}
                render={({ field, fieldState }) => (
                  <>
                    <Input
                      {...field}
                      id={`q-${q.id}`}
                      aria-invalid={fieldState.invalid}
                      value={field.value ?? ""}
                      disabled={disabled}
                      {...(q.type === QuestionType.PHONE
                        ? {
                            type: "tel",
                            autoComplete: "tel",
                            maxLength: LIMITS.phone,
                            placeholder: "+61 491 570 006",
                          }
                        : {
                            maxLength: LIMITS.shortAnswer,
                            placeholder: "Your answer...",
                          })}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </>
                )}
              />
            )}

            {q.type === QuestionType.LONG_TEXT && (
              <Controller
                control={control}
                name={`responses.${q.id}.answer`}
                render={({ field, fieldState }) => (
                  <>
                    <Textarea
                      {...field}
                      id={`q-${q.id}`}
                      aria-invalid={fieldState.invalid}
                      value={field.value ?? ""}
                      disabled={disabled}
                      rows={3}
                      maxLength={LIMITS.longAnswer}
                      placeholder="Your answer..."
                    />
                    <FieldError errors={[fieldState.error]} />
                  </>
                )}
              />
            )}

            {q.type === QuestionType.YES_NO && (
              <Controller
                control={control}
                name={`responses.${q.id}.answer`}
                render={({ field, fieldState }) => (
                  <>
                    <ChoiceCard
                      id={`q-${q.id}`}
                      title={
                        field.value === "true"
                          ? "Yes"
                          : field.value === "false"
                            ? "No"
                            : "—"
                      }
                      invalid={fieldState.invalid}
                      disabled={disabled}
                    >
                      {(control) => (
                        <Switch
                          {...control}
                          // The question names it; the title is its answer.
                          aria-labelledby={`q-${q.id}-label`}
                          aria-invalid={fieldState.invalid}
                          checked={field.value === "true"}
                          disabled={disabled}
                          onCheckedChange={(checked) =>
                            field.onChange(checked ? "true" : "false")
                          }
                        />
                      )}
                    </ChoiceCard>
                    <FieldError errors={[fieldState.error]} />
                  </>
                )}
              />
            )}

            {q.type === QuestionType.MULTIPLE_CHOICE && (
              <Controller
                control={control}
                name={`responses.${q.id}.answer`}
                render={({ field, fieldState }) => (
                  <>
                    <RadioGroup
                      value={field.value ?? undefined}
                      onValueChange={field.onChange}
                      disabled={disabled}
                      aria-labelledby={`q-${q.id}-label`}
                      aria-invalid={fieldState.invalid}
                      className="flex flex-col gap-2"
                    >
                      {q.options.map((opt, i) => (
                        <ChoiceCard
                          key={opt}
                          id={`q-${q.id}-option-${i}`}
                          title={opt}
                          disabled={disabled}
                        >
                          {(control) => (
                            <RadioGroupItem value={opt} {...control} />
                          )}
                        </ChoiceCard>
                      ))}
                    </RadioGroup>
                    <FieldError errors={[fieldState.error]} />
                  </>
                )}
              />
            )}

            {q.type === QuestionType.FILE_UPLOAD && (
              <Controller
                control={control}
                name={`responses.${q.id}.fileUrl`}
                render={({ field, fieldState }) => {
                  const state = uploadState[q.id];
                  return (
                    <div className="flex flex-col gap-1.5">
                      <input
                        ref={(el) => {
                          inputRefs.current[q.id] = el;
                        }}
                        id={`q-${q.id}`}
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            handleFileSelect(q.id, file, field.onChange);
                          e.target.value = "";
                        }}
                      />
                      {field.value ? (
                        <Attachment className="bg-background w-full flex-nowrap">
                          <AttachmentMedia>
                            <Paperclip />
                          </AttachmentMedia>
                          <AttachmentContent>
                            <AttachmentTitle className="font-normal">
                              {state?.name ?? "Uploaded file"}
                            </AttachmentTitle>
                          </AttachmentContent>
                          {!disabled && (
                            <AttachmentActions>
                              <AttachmentAction
                                type="button"
                                aria-label="Remove file"
                                onClick={() => {
                                  field.onChange(null);
                                  setUploadState((prev) => {
                                    const next = { ...prev };
                                    delete next[q.id];
                                    return next;
                                  });
                                }}
                              >
                                <X />
                              </AttachmentAction>
                            </AttachmentActions>
                          )}
                        </Attachment>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full"
                          disabled={state?.uploading || disabled}
                          onClick={() => inputRefs.current[q.id]?.click()}
                        >
                          {state?.uploading ? <Spinner /> : <Paperclip />}
                          {state?.uploading ? "Uploading..." : "Attach file"}
                        </Button>
                      )}
                      {state?.error && <FieldError>{state.error}</FieldError>}
                      <FieldError errors={[fieldState.error]} />
                    </div>
                  );
                }}
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}
