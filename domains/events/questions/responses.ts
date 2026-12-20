import "server-only";

import type { Db } from "@/lib/db";
import { uploadUrlOwner } from "@/domains/upload/lib/paths";
import { answerProblem, cleanAnswer } from "../registration/rules";
import type { ResponseInput } from "./validations";

// Answers that passed checkAnswers: each belongs to one of the Event's
// questions and fits that question's type, and every required question has one.
// Questions left blank have none.
export interface Answers {
  readonly checked: ResponseInput[];
}

const MISSING_REQUIRED =
  "All required questions must be answered before registering.";

const invalid = (label: string) => ({
  error: `Your answer to "${label}" isn't valid.`,
});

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

  const checked = new Map<string, ResponseInput>();
  for (const r of responses) {
    const q = byId.get(r.questionId);
    if (!q) continue;

    const given = cleanAnswer(q, r);
    if (given.fileUrl && uploadUrlOwner(given.fileUrl, "response") !== userId)
      return invalid(q.label);
    if (answerProblem(q, given) === "invalid") return invalid(q.label);
    if (given.answer === null && given.fileUrl === null) checked.delete(q.id);
    else checked.set(q.id, { questionId: q.id, ...given });
  }

  // Asked of every question, as one left out altogether is missing too.
  if (questions.some((q) => answerProblem(q, checked.get(q.id)) === "missing"))
    return { error: MISSING_REQUIRED };
  return { checked: [...checked.values()] };
}

// Replaces all of an Attendee's answers, so a question left blank or not sent
// has none stored.
export async function saveAnswers(
  db: Db,
  eventAttendeeId: string,
  { checked }: Answers
): Promise<void> {
  await db.eventAttendeeResponse.deleteMany({
    where: {
      eventAttendeeId,
      questionId: { notIn: checked.map((r) => r.questionId) },
    },
  });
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
