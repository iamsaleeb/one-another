// lib/dal/questions.ts
import "server-only";

import { prisma, type Db } from "@/lib/db";
import type { QuestionInput } from "./validations";

export const QUESTIONS_LOCKED =
  "Questions people have answered can't be changed or removed.";
export const MUST_BE_OPTIONAL =
  "People have already registered, so new or changed questions must be optional.";

const sameQuestion = (
  a: Pick<QuestionInput, "type" | "label" | "options" | "required">,
  b: Pick<QuestionInput, "type" | "label" | "options" | "required">
) =>
  a.type === b.type &&
  a.label === b.label &&
  a.required === b.required &&
  a.options.length === b.options.length &&
  a.options.every((o, i) => o === b.options[i]);

// Pairs each question sent with the stored one it leaves unchanged, if any.
// Stored ones left over are to be removed.
async function matchStored(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
) {
  const stored = await db.eventQuestion.findMany({
    where: { eventId },
    orderBy: { order: "asc" },
    select: {
      id: true,
      type: true,
      label: true,
      options: true,
      required: true,
      _count: { select: { responses: true } },
    },
  });
  const isAnswered = (q: (typeof stored)[number]) => q._count.responses > 0;
  // Answered ones first, so that they are the ones kept among duplicates.
  const left = [
    ...stored.filter(isAnswered),
    ...stored.filter((q) => !isAnswered(q)),
  ];
  const matched = questions.map((question) => {
    const i = left.findIndex((s) => sameQuestion(s, question));
    return {
      question,
      storedId: i < 0 ? null : (left.splice(i, 1)[0]?.id ?? null),
    };
  });
  return {
    matched,
    removedIds: left.map((q) => q.id),
    removesAnswered: left.some(isAnswered),
  };
}

// Once people have registered, the questions they answered stay as they are,
// and nothing new or changed may be required, so nobody's Registration becomes
// incomplete. Refused here, before the caller writes anything; the caller
// holds the Event's row, so no registration can slip in after.
export async function lockedQuestionsError(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
): Promise<string | null> {
  const registered = await db.eventAttendee.count({ where: { eventId } });
  if (registered === 0) return null;
  const { matched, removesAnswered } = await matchStored(
    db,
    eventId,
    questions
  );
  if (removesAnswered) return QUESTIONS_LOCKED;
  return matched.some((m) => m.storedId === null && m.question.required)
    ? MUST_BE_OPTIONAL
    : null;
}

// Unchanged questions keep their row, and so their answers.
async function replaceQuestions(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
) {
  const { matched, removedIds } = await matchStored(db, eventId, questions);
  if (removedIds.length > 0)
    await db.eventQuestion.deleteMany({ where: { id: { in: removedIds } } });

  const added = [];
  for (const [order, { question, storedId }] of matched.entries()) {
    const libraryItemId = question.libraryItemId ?? null;
    if (storedId) {
      await db.eventQuestion.update({
        where: { id: storedId },
        data: { order, libraryItemId },
      });
    } else {
      const { type, label, options, required } = question;
      added.push({
        eventId,
        type,
        label,
        options,
        required,
        order,
        libraryItemId,
      });
    }
  }
  if (added.length > 0) await db.eventQuestion.createMany({ data: added });
}

export async function syncEventQuestions(
  eventId: string,
  questions: QuestionInput[],
  // The user whose question library learns these questions. `null` for a
  // trusted caller with no user, which syncs the Event only.
  createdById: string | null,
  // A caller's transaction to join. Without one, the replace runs in its own.
  db?: Db
): Promise<void> {
  if (db) await replaceQuestions(db, eventId, questions);
  else
    await prisma.$transaction((tx) => replaceQuestions(tx, eventId, questions));

  if (!createdById) return;

  // Upsert library items for each unique (label, type) pair
  const seen = new Set<string>();
  for (const q of questions) {
    const key = `${q.type}::${q.label}`;
    if (seen.has(key)) continue;
    seen.add(key);

    await (db ?? prisma).questionLibraryItem.upsert({
      where: {
        createdById_label_type: { createdById, label: q.label, type: q.type },
      },
      create: { createdById, type: q.type, label: q.label, options: q.options },
      update: { options: q.options },
    });
  }
}

export async function getQuestionLibraryForUser(userId: string) {
  return prisma.questionLibraryItem.findMany({
    where: { createdById: userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, label: true, options: true },
  });
}
