// lib/dal/questions.ts
import "server-only";

import { prisma, type Db } from "@/lib/db";
import type { QuestionInput } from "./validations";

export const QUESTIONS_LOCKED =
  "Questions can't be changed once people have answered them.";

async function hasResponses(db: Db, eventId: string): Promise<boolean> {
  const count = await db.eventAttendeeResponse.count({
    where: { question: { eventId } },
    take: 1,
  });
  return count > 0;
}

// Questions are locked once anyone has answered them. A save that resends
// them unchanged is fine; one that changes them gets QUESTIONS_LOCKED, so the
// caller can refuse it before writing anything.
export async function lockedQuestionsError(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
): Promise<string | null> {
  if (!(await hasResponses(db, eventId))) return null;
  const existing = await db.eventQuestion.findMany({
    where: { eventId },
    orderBy: { order: "asc" },
    select: { type: true, label: true, options: true, required: true },
  });
  const unchanged =
    existing.length === questions.length &&
    existing.every((e, i) => {
      const q = questions[i];
      return (
        e.type === q.type &&
        e.label === q.label &&
        e.required === q.required &&
        e.options.length === q.options.length &&
        e.options.every((o, j) => o === q.options[j])
      );
    });
  return unchanged ? null : QUESTIONS_LOCKED;
}

async function replaceQuestions(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
) {
  // Locked: callers check lockedQuestionsError first, so these are unchanged.
  if (await hasResponses(db, eventId)) return;

  await db.eventQuestion.deleteMany({ where: { eventId } });
  await db.eventQuestion.createMany({
    data: questions.map((q, i) => ({
      eventId,
      type: q.type,
      label: q.label,
      options: q.options,
      required: q.required,
      order: i,
      libraryItemId: q.libraryItemId ?? null,
    })),
  });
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
