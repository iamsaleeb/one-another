import { formatDayLabel, getEventDays } from "@/lib/datetime";
import { LIMITS } from "@/lib/validations/limits";
import { QuestionType, type Question } from "../questions/validations";
import type { RegistrationFormValues } from "../validations/event";

// A Registration (see GLOSSARY.md) between the database and the form: what an
// Event asks for, how a stored Registration fills the form, and whether what
// was given is enough. Pure, and used on both sides: the form checks each step
// with the same rules the Event lifecycle enforces. Saving replaces the whole
// Registration, so the form must always start from all of it.

export interface Answer {
  answer: string | null;
  fileUrl: string | null;
}

// A viewer's whole Registration, as stored. Answers are keyed by question id.
export interface StoredRegistration {
  phone: string | null;
  notes: string | null;
  selectedDays: string[];
  responses: Record<string, Answer>;
}

// What an Event collects from its Attendees.
export interface Collects {
  phone: boolean;
  notes: boolean;
  // The days an Attendee may choose from; empty unless the Event is open to
  // partial days.
  days: string[];
  questions: Question[];
}

export type RegistrationStep =
  { kind: "details" } | { kind: "question"; question: Question };

export interface StepProblem {
  field: "selectedDays" | `responses.${string}.${"answer" | "fileUrl"}`;
  message: string;
}

// ---------------------------------------------------------------------------
// Days

// The days an Event open to partial days can be attended: its start to its
// end. Empty for any other Event.
export function openDays(event: {
  allowPartialDays: boolean;
  datetime: Date | null;
  endDatetime: Date | null;
  timezone: string | null;
}): string[] {
  return event.allowPartialDays && event.datetime && event.endDatetime
    ? getEventDays(event.datetime, event.endDatetime, event.timezone)
    : [];
}

export function whatItCollects(
  event: Parameters<typeof openDays>[0] & {
    collectPhone: boolean;
    collectNotes: boolean;
  },
  questions: Question[]
): Collects {
  return {
    phone: event.collectPhone,
    notes: event.collectNotes,
    days: openDays(event),
    questions,
  };
}

// The chosen days the Event still has, in order, each once.
export function chosenDays(open: string[], selected: string[] = []): string[] {
  return open.filter((d) => selected.includes(d));
}

// ---------------------------------------------------------------------------
// Answers

type AnswerRules = Pick<Question, "type" | "options" | "required">;

// Only what the question's type takes: a file link, or trimmed text.
export function cleanAnswer(
  { type }: Pick<Question, "type">,
  given?: Partial<Answer>
): Answer {
  return type === QuestionType.FILE_UPLOAD
    ? { answer: null, fileUrl: given?.fileUrl || null }
    : { answer: given?.answer?.trim() || null, fileUrl: null };
}

function fits({ type, options }: AnswerRules, answer: string): boolean {
  switch (type) {
    case QuestionType.SHORT_TEXT:
      return answer.length <= LIMITS.shortAnswer;
    case QuestionType.LONG_TEXT:
      return answer.length <= LIMITS.longAnswer;
    case QuestionType.YES_NO:
      return answer === "true" || answer === "false";
    case QuestionType.MULTIPLE_CHOICE:
      return options.some((o) => o.trim() === answer);
    case QuestionType.FILE_UPLOAD:
      return false;
  }
}

// What is wrong with an answer, if anything. Whose file it is can only be
// checked on the server.
export function answerProblem(
  question: AnswerRules,
  given?: Partial<Answer>
): "missing" | "invalid" | null {
  const { answer, fileUrl } = cleanAnswer(question, given);
  if (answer === null && fileUrl === null)
    return question.required ? "missing" : null;
  return answer !== null && !fits(question, answer) ? "invalid" : null;
}

// ---------------------------------------------------------------------------
// The form

// Whether an Attendee has anything to edit.
export function collectsAnything(collects: Collects): boolean {
  return collectsDetails(collects) || collects.questions.length > 0;
}

function collectsDetails({ phone, notes, days }: Collects): boolean {
  return phone || notes || days.length > 0;
}

// Details first, then one step per question. An Event that collects nothing
// still has the details step, to register from.
export function registrationSteps(collects: Collects): RegistrationStep[] {
  const questions = collects.questions.map((question): RegistrationStep => ({
    kind: "question",
    question,
  }));
  return collectsDetails(collects) || questions.length === 0
    ? [{ kind: "details" }, ...questions]
    : questions;
}

// The form's values for a stored Registration, or for a new one.
export function registrationFormValues(
  collects: Collects,
  stored: StoredRegistration | null
): RegistrationFormValues {
  return {
    phone: stored?.phone ?? "",
    notes: stored?.notes ?? "",
    // No days stored means they signed up for the whole Event, so all are
    // ticked. Days that were stored but are gone must be chosen again.
    selectedDays: stored?.selectedDays.length
      ? chosenDays(collects.days, stored.selectedDays)
      : collects.days,
    responses: Object.fromEntries(
      collects.questions.map((q) => [
        q.id,
        cleanAnswer(q, stored?.responses[q.id]),
      ])
    ),
  };
}

// What stops the user leaving a step, and the field to show it on.
export function stepProblem(
  step: RegistrationStep,
  collects: Collects,
  values: RegistrationFormValues
): StepProblem | null {
  if (step.kind === "details") {
    return collects.days.length > 0 &&
      chosenDays(collects.days, values.selectedDays).length === 0
      ? { field: "selectedDays", message: "Select at least one day." }
      : null;
  }
  const { question: q } = step;
  const given = values.responses?.[q.id];
  const problem = answerProblem(q, {
    answer: given?.answer ?? null,
    fileUrl: given?.fileUrl ?? null,
  });
  if (!problem) return null;
  const part = q.type === QuestionType.FILE_UPLOAD ? "fileUrl" : "answer";
  return {
    field: `responses.${q.id}.${part}`,
    message:
      problem === "missing"
        ? "This field is required."
        : "This answer isn't valid.",
  };
}

// ---------------------------------------------------------------------------
// The summary

function answerText(q: Question, stored?: Answer): string | null {
  const { answer, fileUrl } = cleanAnswer(q, stored);
  if (q.type === QuestionType.FILE_UPLOAD)
    return fileUrl ? "File uploaded" : null;
  if (q.type === QuestionType.YES_NO && answer)
    return answer === "true" ? "Yes" : "No";
  return answer;
}

// Everything an Attendee gave that the Event still collects, ready to show.
export function registrationSummary(
  collects: Collects,
  stored: StoredRegistration
): Array<{ key: string; label: string; value: string }> {
  const days = chosenDays(collects.days, stored.selectedDays);
  return [
    {
      key: "days",
      label: "Days",
      value: days.map(formatDayLabel).join("\n"),
    },
    {
      key: "phone",
      label: "Phone number",
      value: collects.phone ? stored.phone : null,
    },
    {
      key: "notes",
      label: "Dietary / accessibility needs",
      value: collects.notes ? stored.notes : null,
    },
    ...collects.questions.map((q) => ({
      key: q.id,
      label: q.label,
      value: answerText(q, stored.responses[q.id]),
    })),
  ].flatMap(({ key, label, value }) => (value ? [{ key, label, value }] : []));
}
