import "server-only";

import { Prisma } from "@prisma/client";
import { CATEGORIES } from "@/domains/events/categories";
import { prisma } from "@/lib/db";
import { SEARCH_LIMIT } from "@/lib/types/search";

// Search's spelling guess: the rows with words that look like the text's, such
// as "Worship" for "worshp". `<%` is pg_trgm's "is similar to a word in".

// Shorter words share too little with anything, and one digit off is another
// place, not a misspelling. Only the start of a long text is read, and each
// word once, since every letter slows the query.
function guessableWords(text: string): string[] {
  const words = text
    .slice(0, 60)
    .toLowerCase()
    .match(/\p{L}{4,}/gu);
  return [...new Set(words)];
}

// Every word, so that "hope church" does not find "Grace Church".
function looksLike(words: string[], column: Prisma.Sql): Prisma.Sql {
  const each = words.map((word) => Prisma.sql`${word} <% ${column}`);
  return Prisma.sql`(${Prisma.join(each, " AND ")})`;
}

// How alike counts as similar, from 0 to 1. Postgres' own 0.6 misses everyday
// slips such as "chrismas" (0.58) and "servnts" (0.545); at 0.5, "youth"
// starts to match "South".
async function selectIds(query: Prisma.Sql): Promise<string[]> {
  const [, rows] = await prisma.$transaction([
    prisma.$executeRaw`SET LOCAL pg_trgm.word_similarity_threshold = 0.54`,
    prisma.$queryRaw<Array<{ id: string }>>(query),
  ]);
  return rows.map((r) => r.id);
}

// The closest public, upcoming Events. The filters are applied here as well as
// by the caller, so that the limit counts only Events that will be shown.
export async function similarEventIds(
  text: string,
  category?: string,
  range?: { gte: Date; lt: Date }
): Promise<string[]> {
  const words = guessableWords(text);
  if (words.length === 0) return [];
  // Looked up first, so Postgres can tell how few Events they cover.
  const categories = await selectIds(Prisma.sql`
    SELECT c.id
    FROM unnest(
      ${CATEGORIES.map((c) => c.id)}::text[],
      ${CATEGORIES.map((c) => c.label)}::text[]
    ) AS c(id, label)
    WHERE ${looksLike(words, Prisma.sql`c.label`)}`);
  const guess = words.join(" ");
  return selectIds(Prisma.sql`
    SELECT id FROM events
    WHERE NOT is_draft AND end_datetime > ${new Date()}
      ${category ? Prisma.sql`AND category = ${category}` : Prisma.empty}
      ${range ? Prisma.sql`AND datetime >= ${range.gte} AND datetime < ${range.lt}` : Prisma.empty}
      AND (${looksLike(words, Prisma.sql`title`)}
        OR ${looksLike(words, Prisma.sql`location`)}
        OR organiser_id = ANY(ARRAY(
          SELECT id FROM organisers WHERE ${looksLike(words, Prisma.sql`name`)}))
        OR category = ANY(${categories}))
    ORDER BY greatest(word_similarity(${guess}, title),
      word_similarity(${guess}, location)) DESC, datetime, id
    LIMIT ${SEARCH_LIMIT}`);
}

export async function similarChurchIds(text: string): Promise<string[]> {
  const words = guessableWords(text);
  if (words.length === 0) return [];
  return selectIds(Prisma.sql`
    SELECT c.id FROM churches c LEFT JOIN addresses a ON a.id = c.address_id
    WHERE ${looksLike(words, Prisma.sql`c.name`)}
      OR ${looksLike(words, Prisma.sql`a.street`)}
      OR ${looksLike(words, Prisma.sql`a.suburb`)}
      OR ${looksLike(words, Prisma.sql`a.city`)}
    ORDER BY word_similarity(${words.join(" ")}, c.name) DESC, c.name, c.id
    LIMIT ${SEARCH_LIMIT}`);
}
