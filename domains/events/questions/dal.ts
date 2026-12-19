// lib/dal/questions.ts
import "server-only";

import { prisma, type Db } from "@/lib/db";
import type { QuestionInput } from "./validations";

export const QUESTIONS_LOCKED =
  "Questions can't be changed once people have answered them. You can still add optional ones after them.";
export const ADDED_MUST_BE_OPTIONAL =
  "People have already registered, so questions you add now must be optional.";

async function hasResponses(db: Db, eventId: string): Promise<boolean> {
  const count = await db.eventAttendeeResponse.count({
    where: { question: { eventId } },
    take: 1,
  });
  return count > 0;
}

// Questions are locked once anyone has answered them: they stay as they are,
// first and in order. Only optional ones may be added after them, so nobody's
// Registration becomes incomplete. Anything else is refused here, before the
// caller writes anything.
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
  const kept = existing.every((e, i) => {
    const q = questions.at(i);
    return (
      q !== undefined &&
      e.type === q.type &&
      e.label === q.label &&
      e.required === q.required &&
      e.options.length === q.options.length &&
      e.options.every((o, j) => o === q.options[j])
    );
  });
  if (!kept) return QUESTIONS_LOCKED;
  return questions.slice(existing.length).some((q) => q.required)
    ? ADDED_MUST_BE_OPTIONAL
    : null;
}

async function replaceQuestions(
  db: Db,
  eventId: string,
  questions: QuestionInput[]
) {
  // Locked: callers check lockedQuestionsError first, so the stored ones are
  // unchanged and only those after them are new.
  const kept = (await hasResponses(db, eventId))
    ? await db.eventQuestion.count({ where: { eventId } })
    : 0;
  if (kept === 0) await db.eventQuestion.deleteMany({ where: { eventId } });

  const added = questions.slice(kept);
  if (added.length === 0) return;
  await db.eventQuestion.createMany({
    data: added.map((q, i) => ({
      eventId,
      type: q.type,
      label: q.label,
      options: q.options,
      required: q.required,
      order: kept + i,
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
