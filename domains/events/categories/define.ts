// A Category (see GLOSSARY.md) is defined once, here in code. An Event or
// Series stores only its Category's id; everything else about a Category is
// read from its definition. See docs/adr/0002-categories-as-code-registry.md.

export interface CategoryColors {
  bg: string;
  text: string;
  // Styles a selected filter toggle. Tailwind needs the full class names.
  on: string;
}

export interface CategoryDefinition<Id extends string = string> {
  // Stable and stored: never change it once Events use it.
  id: Id;
  label: string;
  colors: CategoryColors;
  // "required": an Event in this Category always takes registrations.
  registration?: "required" | "optional";
  // Whether Attendees may choose which of the Event's days they attend.
  partialDays?: boolean;
}

export function defineCategory<const Id extends string>(
  definition: CategoryDefinition<Id>
): CategoryDefinition<Id> {
  return definition;
}
