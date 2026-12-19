// lib/validations/questions.ts
import { z } from "zod";
import { QuestionType } from "@prisma/client";
import { LIMITS, text } from "@/lib/validations/limits";

export { QuestionType };

export const TYPE_LABELS: Record<QuestionType, string> = {
  PHONE: "Phone number",
  SHORT_TEXT: "Short text",
  LONG_TEXT: "Long text",
  YES_NO: "Yes / No",
  MULTIPLE_CHOICE: "Multiple choice",
  FILE_UPLOAD: "File upload",
};

export interface Question {
  id: string;
  type: QuestionType;
  label: string;
  options: string[];
  required: boolean;
}

export interface LibraryItem {
  id: string;
  type: QuestionType;
  label: string;
  options: string[];
}

export const questionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(QuestionType),
  label: text(LIMITS.shortText).min(1, "Question text is required"),
  options: z
    .array(text(LIMITS.shortText).min(1))
    .max(LIMITS.options)
    .default([]),
  required: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  libraryItemId: z.string().optional(),
});

export type QuestionInput = z.infer<typeof questionSchema>;

// Commonly asked, so the wizard adds them in one tap.
export const READY_MADE_QUESTIONS: Array<
  Pick<QuestionInput, "type" | "label" | "options" | "required">
> = [
  {
    type: QuestionType.PHONE,
    label: "Phone number",
    options: [],
    required: false,
  },
  {
    type: QuestionType.LONG_TEXT,
    label: "Dietary / accessibility needs",
    options: [],
    required: false,
  },
];

// The question drawer's form. Options are objects so useFieldArray can key
// them; blank ones are dropped on save.
export const questionFormSchema = z
  .object({
    type: z.enum(QuestionType),
    label: text(LIMITS.shortText).min(1, "Question text is required"),
    options: z
      .array(z.object({ value: z.string().max(LIMITS.shortText) }))
      .max(LIMITS.options, `At most ${LIMITS.options} options`),
    required: z.boolean(),
    libraryItemId: z.string().optional(),
  })
  .refine(
    (q) =>
      q.type !== QuestionType.MULTIPLE_CHOICE ||
      q.options.some((o) => o.value.trim().length > 0),
    { path: ["options"], message: "Add at least one option" }
  );

export type QuestionFormInput = z.infer<typeof questionFormSchema>;

export const responseValueSchema = z.object({
  answer: z.string().max(LIMITS.longAnswer).nullable().optional(),
  fileUrl: z.url().nullable().optional(),
});

export type ResponseInput = z.infer<typeof responseValueSchema> & {
  questionId: string;
};
