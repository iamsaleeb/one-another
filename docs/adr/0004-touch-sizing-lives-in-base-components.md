# Touch sizing lives in the base components

The app ships only inside the iOS/Android Capacitor shell, so every tappable control must meet the native minimum: 44pt on iOS (Material asks for 48dp). Sizes used to be set screen by screen, which let them drift down to 16–36px. Now the base components in `components/ui` own them, and screens never override them.

- **`--spacing-touch` (44px)** in `app/globals.css` is the minimum. It gives `h-touch`, `size-touch`, `min-h-touch` and so on, and is registered with tailwind-merge in `cn()` so overrides merge correctly. Default controls use it: Button, Input, InputGroup, Select, NativeSelect, Toggle, menu and select rows, calendar days, the dialog close button.
- **`touch-hitbox`** grows an element's tap area to at least `--spacing-touch` without changing how it looks. It's centred and sized with `max()`, so it fits any size and does nothing on controls that are already big enough. It's in the base classes of Button (and so InputGroupButton), Toggle, Checkbox, Radio, Switch and TextLink. Smaller looks (`sm`, `xs`, chips, checkboxes) stay small but are still 44px to tap. A tappable element that isn't a base control, such as a badge that opens a tooltip or the logo link, gets `touch-hitbox` too. It needs `::after`, so it can't go on an `<input>` or `<select>`: those are always at least `h-touch` instead, and have no smaller size.
- **Neighbouring small controls need `gap-2`** (8px), so that each 36px control keeps a 44px tap area of its own. Hitboxes that overlap still work, but the later control wins the overlap. Don't put `xs` controls side by side.
- **Screens choose props, not heights.**
  - A look that doesn't exist yet becomes a variant in `components/ui`: Button `size="icon-xl"` with `shape="round"` for the floating action button, Button `variant="field"` for a picker trigger (such as a date) that must look like the Input beside it, Toggle `variant="chip"`, `TextLink` for links in text, and Skeleton `variant="control"` and `variant="tabs"` for placeholders with the same height as the real control.
  - A piece composed from base controls and used on many screens lives in `components/`, for example `BackHeader` for a pushed screen's back button and title.
  - ESLint (`no-restricted-syntax` and `TOUCH_CONTROLS` in `eslint.config.mjs`) rejects `h-*`, `size-*`, `min-h-*` and `max-h-*` classes on base controls outside `components/ui`.
- **Text in inputs is at least 16px at every width**, including on iPad and in the calendar's month and year selects. Otherwise iOS zooms the page when an input gets focus. Pinch-zoom stays on.

## Considered Options

- **48px everywhere (Material)**: bigger than iOS needs, and makes forms feel heavy. 44px with `touch-hitbox` meets iOS, and the hitbox brings small controls close to 48dp anyway.
- **Making every control visibly 44px**: checkboxes, chips and inline links would look oversized. The hitbox keeps their look and fixes the tap area.
- **Fixed insets per size** (`after:-inset-1` for 36px, `after:-inset-2.5` for 24px): what we had first. Each size needed its own number, and changing a size broke its hitbox. The centred `max()` hitbox needs no numbers.
- **A review checklist instead of a lint rule**: relies on people remembering; the overrides were exactly what crept in before. The rule can't see plain `<a>` or `<div onClick>` elements, which is one more reason to build tappable things from base controls.
