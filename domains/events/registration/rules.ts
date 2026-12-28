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
// An answer as it arrives, from the form or the server's input.
interface GivenAnswer {
  answer?: string | null;
  fileUrl?: string | null;
}

// A viewer's whole Registration, as stored. Answers are keyed by question id.
export interface StoredRegistration {
  selectedDays: string[];
  responses: Record<string, Answer>;
}

// What an Event collects from its Attendees.
export interface Collects {
  // The days an Attendee may choose from; empty unless the Event is open to
  // partial days.
  days: string[];
  questions: Question[];
}

// One screen of the form. An Event that collects nothing has a single step
// with no questions, to register from.
export type RegistrationStep =
  { kind: "days" } | { kind: "questions"; questions: Question[] };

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
  event: Parameters<typeof openDays>[0],
  questions: Question[]
): Collects {
  return { days: openDays(event), questions };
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
  given?: GivenAnswer
): Answer {
  return type === QuestionType.FILE_UPLOAD
    ? { answer: null, fileUrl: given?.fileUrl || null }
    : { answer: given?.answer?.trim() || null, fileUrl: null };
}

function fits({ type, options }: AnswerRules, answer: string): boolean {
  switch (type) {
    case QuestionType.PHONE:
      return answer.length <= LIMITS.phone;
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
  given?: GivenAnswer
): "missing" | "invalid" | null {
  const { answer, fileUrl } = cleanAnswer(question, given);
  if (answer === null && fileUrl === null)
    return question.required ? "missing" : null;
  return answer !== null && !fits(question, answer) ? "invalid" : null;
}

// ---------------------------------------------------------------------------
// The form

// Whether an Attendee has anything to edit.
export function collectsAnything({ days, questions }: Collects): boolean {
  return days.length > 0 || questions.length > 0;
}

const MAX_PER_STEP = 3;

// Answers that are simply typed can share a screen; the rest take one each.
function isTyped({ type }: Question): boolean {
  return (
    type === QuestionType.PHONE ||
    type === QuestionType.SHORT_TEXT ||
    type === QuestionType.LONG_TEXT
  );
}

// The days first, then the questions in order, with neighbouring typed ones
// sharing a screen.
export function registrationSteps({
  days,
  questions,
}: Collects): [RegistrationStep, ...RegistrationStep[]] {
  const screens: Question[][] = [];
  for (const q of questions) {
    const last = screens.at(-1);
    if (last && last.length < MAX_PER_STEP && isTyped(q) && last.every(isTyped))
      last.push(q);
    else screens.push([q]);
  }
  const steps = screens.map((shown): RegistrationStep => ({
    kind: "questions",
    questions: shown,
  }));
  if (days.length > 0) return [{ kind: "days" }, ...steps];
  const [first = { kind: "questions", questions: [] }, ...rest] = steps;
  return [first, ...rest];
}

// The form's values for a stored Registration, or for a new one, which starts
// with the phone number from the user's profile.
export function registrationFormValues(
  collects: Collects,
  stored: StoredRegistration | null,
  profilePhone?: string | null
): RegistrationFormValues {
  const given = (q: Question) =>
    stored
      ? stored.responses[q.id]
      : { answer: q.type === QuestionType.PHONE ? profilePhone : null };
  return {
    // No days stored means they signed up for the whole Event, so all are
    // ticked. Days that were stored but are gone must be chosen again.
    selectedDays: stored?.selectedDays.length
      ? chosenDays(collects.days, stored.selectedDays)
      : collects.days,
    responses: Object.fromEntries(
      collects.questions.map((q) => [q.id, cleanAnswer(q, given(q))])
    ),
  };
}

// Everything that stops the user leaving a step, and where to show it.
export function stepProblems(
  step: RegistrationStep,
  collects: Collects,
  values: RegistrationFormValues
): StepProblem[] {
  if (step.kind === "days") {
    return chosenDays(collects.days, values.selectedDays).length === 0
      ? [{ field: "selectedDays", message: "Select at least one day." }]
      : [];
  }
  return step.questions.flatMap((q): StepProblem[] => {
    const problem = answerProblem(q, values.responses?.[q.id]);
    if (!problem) return [];
    const part = q.type === QuestionType.FILE_UPLOAD ? "fileUrl" : "answer";
    return [
      {
        field: `responses.${q.id}.${part}`,
        message:
          problem === "missing"
            ? "This field is required."
            : "This answer isn't valid.",
      },
    ];
  });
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
    ...collects.questions.map((q) => ({
      key: q.id,
      label: q.label,
      value: answerText(q, stored.responses[q.id]),
    })),
  ].flatMap(({ key, label, value }) => (value ? [{ key, label, value }] : []));
}
