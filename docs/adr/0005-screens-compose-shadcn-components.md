# Screens compose shadcn components; looks come from their variants

Screens used to restyle shadcn components with classes: nearly every `Card` set its own padding (`gap-0 p-5`, `py-0` with `p-4`, `gap-0 overflow-hidden py-0`), the segmented filters copied the same "on" colours nine times, bordered form sections were hand-built `div`s, and bottom bars repeated a raw shadow value. Each copy drifted a little. Now a screen picks a component, variant and size, and the look lives in one place.

- **Use the shadcn component, composed the way shadcn documents it.** `Card` with `CardHeader`/`CardContent`; `FieldLabel` wrapping `Field` for a switch, checkbox or radio card; `Empty` for an empty or upload area; `Item asChild` for a tappable row; `Button asChild` for a link that looks like a button. No `role="button"` divs, no hand-built bordered boxes.
- **A missing look becomes a variant in `components/ui`.** The components there are ours (shadcn copies them in), so we extend them with `cva` like shadcn does:
  - `Card` `size`: `default` (20px, the page padding), `sm` (16px, list items and sections inside another card), `flush` (no padding: rows or media to the edge; a `CardContent` inside pads itself 16px).
  - `Card` `variant`: `default`, `outline` (a section inside a card or drawer), `accent` (a category's own details), `tinted` (a page's hero card).
  - `Toggle` `variant="segment"` for a segmented filter or view switch, and `chip` for filter chips.
- **A piece built from shadcn components and used on several screens lives in `components/`:** `StickyBar` (the bar holding a page's tabs or filter), `BottomBar` (a bar fixed above the home indicator), `BackHeader`, `BodyText`.
- **Tokens, not raw values.** Shadows are `shadow-card` and `shadow-bar` in `app/globals.css`, registered with tailwind-merge in `cn()`. Colours come from the theme variables; the only literal colours are third-party brand logos.
- **ESLint keeps it that way** (`no-restricted-syntax` in `eslint.config.mjs`): no padding or gap classes on `Card`, no padding on `CardHeader`/`CardContent`/`CardFooter`, and the touch-sizing rules from [ADR 0004](0004-touch-sizing-lives-in-base-components.md). Laying out a `CardContent`'s children with flex and gap is fine.
- **Updating from shadcn:** `npx shadcn add` overwrites a component. Diff it against ours and keep our variants, sizes and touch sizing.

## Considered Options

- **Keep shadcn's stock components untouched and style on the screen**: this is what drifted. shadcn's own guidance is to edit the copied components.
- **Card padding props instead of sizes** (`padding="lg"`): more freedom, which is the problem. Three sizes cover every card in the app.
