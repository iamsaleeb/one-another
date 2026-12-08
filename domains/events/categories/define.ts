import type { z } from "zod";
import type { Season } from "./season";

// A Category (see GLOSSARY.md) is defined once, here in code. An Event or
// Series stores only its Category's id; everything else about a Category is
// read from its definition. See docs/adr/0002-categories-as-code-registry.md.

export interface CategoryColors {
  bg: string;
  text: string;
  // Styles a selected filter toggle. Tailwind needs the full class names.
  on: string;
}

// Category details: the fields only this Category has, such as a camp's
// agenda. Stored as `{ v, ...fields }` in events.category_details. They are
// content to show, never a rule the app enforces: rules are columns.
export interface CategoryDetailsDefinition<
  S extends z.ZodObject = z.ZodObject,
> {
  // The shape's version. Bump it when the fields change, and teach `migrate`
  // to bring older values up to it. New fields are optional or defaulted.
  v: number;
  // What publishing requires.
  schema: S;
  // What auto-save accepts mid-typing: the limits, not the minimums.
  draft: z.ZodObject;
  // A new Event's details, and what a draft gets on switching to it.
  defaults: z.input<S>;
  // Brings a value stored at an older version up to `v`.
  migrate?: (raw: Record<string, unknown>, fromV: number) => unknown;
}

export interface CategoryDefinition<
  Id extends string = string,
  S extends z.ZodObject = z.ZodObject,
> {
  // Stable and stored: never change it once Events use it.
  id: Id;
  label: string;
  colors: CategoryColors;
  // When it may be chosen each year; any time if none. Outside it, it can't
  // be given to a new Event, a draft or a first publish, and its filter is
  // hidden, but its Events still show and can still be edited.
  season?: Season;
  // Closed for good: like being out of Season every day. Retire a Category
  // rather than removing it while Events use it.
  retired?: boolean;
  // "required": an Event in this Category always takes registrations. Left
  // out, whoever creates each Event chooses.
  registration?: "required";
  // Whether Attendees may choose which of the Event's days they attend.
  partialDays?: boolean;
  details?: CategoryDetailsDefinition<S>;
}

// Keeps the definition's exact type, so the registry knows its id and
// whether it has details, and its UI receives its details typed.
export function defineCategory<const D extends CategoryDefinition>(
  definition: D
): D {
  return definition;
}

// The parsed details of a Category, as its UI receives them.
export type DetailsOf<C> = C extends { details: { schema: infer S } }
  ? S extends z.ZodType
    ? z.output<S>
    : never
  : never;
