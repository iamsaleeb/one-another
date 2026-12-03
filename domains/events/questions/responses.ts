import "server-only";

import { QuestionType } from "@prisma/client";
import type { Db } from "@/lib/db";
import { LIMITS } from "@/lib/validations/limits";
import { uploadUrlOwner } from "@/domains/upload/lib/paths";
import type { ResponseInput } from "./validations";

// Answers that passed checkAnswers: each belongs to one of the Event's
// questions, fits that question's type, and every required question has one.
export interface Answers {
  readonly checked: ResponseInput[];
}

const MISSING_REQUIRED =
  "All required questions must be answered before registering.";

const invalid = (label: string) => ({
  error: `Your answer to "${label}" isn't valid.`,
});

interface Question {
  type: QuestionType;
  options: string[];
}

// Whether a non-empty text answer fits its question.
function fits(q: Question, answer: string): boolean {
  switch (q.type) {
    case QuestionType.SHORT_TEXT:
      return answer.length <= LIMITS.shortAnswer;
    case QuestionType.LONG_TEXT:
      return answer.length <= LIMITS.longAnswer;
    case QuestionType.YES_NO:
      return answer === "true" || answer === "false";
    case QuestionType.MULTIPLE_CHOICE:
      return q.options.some((o) => o.trim() === answer);
    case QuestionType.FILE_UPLOAD:
      return false;
  }
}

// Checked before anything is written, so a registration with a bad or missing
// answer leaves nothing behind. Client-side checks are bypassable; these are
// the rules:
// - answers to other Events' questions are dropped;
// - text answers fit the question: within length, a yes/no, or one of the
//   choices; a file link sent with one is ignored;
// - a file answer is a file this user uploaded for a response, in our store.
export async function checkAnswers(
  db: Db,
  eventId: string,
  userId: string,
  responses: ResponseInput[]
): Promise<{ error: string } | Answers> {
  const questions = await db.eventQuestion.findMany({
    where: { eventId },
    select: {
      id: true,
      required: true,
      type: true,
      label: true,
      options: true,
    },
  });
  const byId = new Map(questions.map((q) => [q.id, q]));

  const checked: ResponseInput[] = [];
  for (const r of responses) {
    const q = byId.get(r.questionId);
    if (!q) continue;

    if (q.type === QuestionType.FILE_UPLOAD) {
      const fileUrl = r.fileUrl ?? null;
      if (fileUrl && uploadUrlOwner(fileUrl, "response") !== userId)
        return invalid(q.label);
      checked.push({ questionId: q.id, answer: null, fileUrl });
      continue;
    }

    const answer = r.answer?.trim() || null;
    if (answer !== null && !fits(q, answer)) return invalid(q.label);
    checked.push({ questionId: q.id, answer, fileUrl: null });
  }

  const answeredIds = new Set(
    checked
      .filter((r) => r.answer != null || r.fileUrl != null)
      .map((r) => r.questionId)
  );
  if (questions.some((q) => q.required && !answeredIds.has(q.id))) {
    return { error: MISSING_REQUIRED };
  }
  return { checked };
}

export async function saveAnswers(
  db: Db,
  eventAttendeeId: string,
  { checked }: Answers
): Promise<void> {
  for (const r of checked) {
    const values = { answer: r.answer ?? null, fileUrl: r.fileUrl ?? null };
    await db.eventAttendeeResponse.upsert({
      where: {
        eventAttendeeId_questionId: {
          eventAttendeeId,
          questionId: r.questionId,
        },
      },
      create: { eventAttendeeId, questionId: r.questionId, ...values },
      update: values,
    });
  }
}
