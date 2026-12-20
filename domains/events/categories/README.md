# Categories

Every Category (see `GLOSSARY.md`) is defined here in code. An Event or Series
stores only its Category's id; everything else is read from the definition.
Why it works this way: `docs/adr/0002-categories-as-code-registry.md`.

| File                       | What it holds                                                       |
| -------------------------- | ------------------------------------------------------------------- |
| `define.ts`                | The shape of a definition, and `defineCategory`                     |
| `index.ts`                 | The registry (`CATEGORIES`), lookups, and which Categories are open |
| `season.ts`                | Seasons: recurring month-day windows                                |
| `details.ts`               | Checking Category details on save, and reading them back            |
| `ui.ts`                    | Each Category's UI for its details                                  |
| `<category>/definition.ts` | One Category. No React: server code imports it                      |
| `<category>/*.tsx`         | That Category's UI, if it has details                               |

## Adding a Category

1. Make a folder named after it, with a `definition.ts` (`christmas-carols/`
   is a seasonal one):

   ```ts
   import { defineCategory } from "../define";

   export const christmasCarols = defineCategory({
     id: "CHRISTMAS_CAROLS", // stored; never change it once used
     label: "Christmas Carols",
     colors: {
       bg: "bg-red-100",
       text: "text-red-700",
       on: "data-[state=on]:bg-red-100 data-[state=on]:text-red-700",
     },
     season: { from: "12-01", to: "12-26" }, // optional
   });
   ```

   Write the Tailwind classes out in full: Tailwind only finds whole class
   names.

2. Add it to `CATEGORIES` in `index.ts`, where it should appear in pickers.

That is all a Category without details needs. No migration: the id is
checked by the registry, not by the database.

### Optional settings

- `season`: when it may be chosen each year, both days included. It may run
  over the new year (`{ from: "12-01", to: "01-06" }`). Out of Season it can't
  be chosen, but its Events still show and stay editable.
- `registration: "required"`: its Events always take registrations.
- `partialDays: true`: Attendees may choose which of an Event's days they come
  to.

A rule the app enforces (capacity, who may attend, which days they may choose)
is a column every Event has, which a Category switches on. Anything else to ask
Attendees is a Question. If a new Category needs a
rule no column holds yet, add the column with a migration; don't put it in
Category details.

## Category details

Fields only this Category has, shown on its Events. `camp/` (an agenda) and
`christmas-carols/` (a route and what to bring) are worked examples.

1. In `definition.ts`, add `details`:

   ```ts
   details: {
     v: 1,
     schema,       // what publishing requires
     draft,        // what auto-save accepts: the limits, not the minimums
     defaults,     // a new Event's details; must pass both schemas
   },
   ```

   Every field needs a default or must be optional, so a draft can switch to
   the Category with nothing filled in.

2. Write its UI beside it:
   - `form-step.tsx`: a wizard step editing `details.*` on the Event form
     (`useFormContext`).
   - `review-summary.tsx`: its summary on the wizard's Review step.
   - `details-section.tsx`: its section on the Event page, given the parsed
     `details`.

3. Add it to `CATEGORY_UI` in `ui.ts`. The type check fails until a Category
   with details has its UI there, and the UI's props are typed from the
   schema.

Details are stored in `events.category_details` as `{ v, ...fields }`.

### Changing a Category's details

Adding an optional or defaulted field needs nothing more. For anything else
(renaming, changing a type, making a field required), bump `v` and add a
`migrate(raw, fromV)` that turns an older value into the current shape; stored
details are brought up to date as they are read. Details that still fail are
logged (`[category-details]`) and left off the page, never replaced with
defaults.

## Retiring a Category

Never remove a Category while Events use it: their pages would show "Event".
Set `retired: true` instead. It then can't be chosen, like a Category out of
Season every day, while its Events still show.
