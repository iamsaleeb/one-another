import type { z } from "zod";
import { getCategory } from "./index";

// Category details (see GLOSSARY.md): checked strictly on write, read
// leniently. A value that can't be read is reported and left out, never
// replaced with defaults. See docs/adr/0002-categories-as-code-registry.md.

export type StoredDetails = Record<string, unknown>;

interface Options {
  // A draft is checked against what auto-save accepts, not what publishing
  // requires.
  draft: boolean;
}

// Checks `raw` as the Category's details. The value to store carries the
// shape's version; a Category without details stores `{}`, so switching a
// draft to it drops the details of the Category it had.
export function checkDetails(
  categoryId: string | null | undefined,
  raw: unknown,
  { draft }: Options
): { value: StoredDetails } | { issues: z.core.$ZodIssue[] } {
  const details = getCategory(categoryId)?.details;
  if (!details) return { value: {} };
  const parsed = (draft ? details.draft : details.schema).safeParse(
    raw ?? details.defaults
  );
  if (!parsed.success) return { issues: parsed.error.issues };
  return { value: { v: details.v, ...parsed.data } };
}

// A Zod refinement for an Event form: checks `details` against its
// Category's, reporting each issue at its place under `details`. It runs even
// when other fields have failed, so the details step shows its own errors.
export function refineDetails(draft: boolean) {
  return [
    (
      input: { category?: string; details?: unknown },
      ctx: z.core.$RefinementCtx
    ) => {
      const result = checkDetails(input.category, input.details, { draft });
      if ("value" in result) return;
      for (const issue of result.issues) {
        ctx.addIssue({
          code: "custom",
          message: issue.message,
          path: ["details", ...issue.path],
        });
      }
    },
    { when: () => true },
  ] as const;
}

// The details a new Event in this Category starts with.
export function detailsDefaults(
  categoryId: string | null | undefined
): StoredDetails {
  const details = getCategory(categoryId)?.details;
  // Parsing makes a fresh copy, which the form may edit in place.
  return details ? details.draft.parse(details.defaults) : {};
}

// Reads stored details, bringing an older version up to date. Null when the
// Category has none, or when they can't be read: that is reported, and the
// page shows the Event without them.
export function readDetails(
  categoryId: string | null | undefined,
  raw: unknown,
  { draft, eventId }: Options & { eventId: string }
): StoredDetails | null {
  const details = getCategory(categoryId)?.details;
  if (!details) return null;

  const fail = (reason: string, extra?: unknown) => {
    console.error(
      `[category-details] Event ${eventId} (${categoryId}): ${reason}`,
      extra ?? ""
    );
    return null;
  };

  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return fail("not an object");
  const { v, ...fields } = raw as Record<string, unknown>;
  const fromV = typeof v === "number" ? v : 0;
  if (fromV > details.v)
    return fail(`version ${fromV} is newer than ${details.v}`);

  let value: unknown = fields;
  if (fromV < details.v) {
    if (!details.migrate) return fail(`no migration from version ${fromV}`);
    value = details.migrate(fields, fromV);
  }

  const parsed = (draft ? details.draft : details.schema).safeParse(value);
  if (!parsed.success) return fail("invalid", parsed.error.issues);
  return parsed.data;
}
