# One theme, kept in tokens and base components

The app has one light theme. Its look (colours, corners, shadows, the floating
bars) is set in `app/globals.css` and in the variants of `components/ui`.
Screens pick from those by name and don't set their own.

## Why

- Dark mode doubled the colours to choose and check, and nobody had designed
  it: it came with shadcn and followed the phone's setting.
- Screens had drifted. The same card had five paddings, section titles had two
  sizes, and Categories carried class names for every place they appeared.

## How it works

- **Colours** are semantic: `bg-card`, `text-primary`, `text-destructive`.
- **Tones** (`lib/tones.ts`) are accents a thing can take on, such as an
  Event's Category. A `tone-*` class on a card or page sets the accent;
  `bg-tone` and `text-tone-foreground` inside it read it, falling back to the
  brand's. A new Category names a tone and needs no other styling. Red is not a
  tone: it means cancelled, deleted or unread.
- **Cards** take their spacing from `size`: `default`, `padded` or `flush`. Each
  sets shadcn's `--card-spacing`, which the Card's parts read.
- **Lists of rows** are a `ListCard` of `LinkRow`s or `Item`s. **Detail pages**
  are built from `components/detail-page.tsx`, and their main action sits in a
  `FloatingBar`. **Empty lists** use `EmptyState`.

Lint rejects `dark:` classes, raw palette or hex colours, and a Card padded by
class. `components/ui` isn't linted, so `theme.test.ts` checks it for `dark:`.

## Consequences

- When adding a shadcn component, delete its `dark:` classes.
- When a screen needs a look that doesn't exist, add a variant or token.
- `public/offline.html` can't load the stylesheet, so it repeats five colours.
- The native shells are pinned to light as well (`capacitor.config.ts`,
  `Info.plist`, `styles.xml`), so the status bar keeps dark text. That needs a
  new app build; a web deploy alone doesn't change it.
