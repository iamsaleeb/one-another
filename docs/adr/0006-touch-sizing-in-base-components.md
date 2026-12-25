# Touch sizing lives in the base components

Everything tappable is at least 44px to tap: Apple's minimum, and above the
24px that WCAG 2.2 asks for. The controls in `components/ui` see to it, and
screens don't size them.

## Why

- The app ships only to phones. shadcn's controls are sized for a mouse: 16px
  checkboxes, 24 to 36px buttons and inputs.
- Screens had shrunk controls further, one class at a time.

## How it works

- **`--spacing-touch`** (44px, `app/globals.css`) gives `h-touch`, `size-touch`
  and so on. It is the default size of buttons, inputs, selects, tabs, toggles
  and menu rows.
- **`touch-hitbox`** grows only the tap area, for what should look smaller:
  `sm` buttons, chips, checkboxes, radios, switches and `TextLink`. It uses
  `::after`, so an element that clips (a Badge, an Avatar, a scrolling row
  without padding) cuts it off.
- **Small controls side by side are `gap-2` apart**, so their tap areas meet
  but don't overlap.
- **A setting with a switch, checkbox or radio is a `ChoiceCard`**, shadcn's
  choice card: the whole box is tappable.
- **Text in fields is 16px.** iOS zooms in on a field with smaller text.
- **Placeholders** use the Skeleton's `control`, `control-lg`, `tabs` and
  `switch` variants, as tall as the real thing.

Lint rejects a height or size class on a control outside `components/ui`, and a
control inside a Badge or Avatar. It also rejects a plain `<button>`, unless a
component with `asChild` sizes it. It can't tell a plain link in a sentence from
one on its own, so using `TextLink` for the latter is up to the author.

## Consequences

- On a 320px wide phone the calendar's days and the sign-in code's boxes shrink
  to about 39px wide, as seven and six of them must fit in a row.
- When adding a shadcn control, give it these sizes and add it to
  `TOUCH_CONTROLS` in `eslint.config.mjs`.
- When a screen needs another size, add a size to the control.
- A link in the middle of a sentence is left as it is, which WCAG allows. A
  larger tap area would cover the lines around it.
