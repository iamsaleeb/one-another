# Touch sizing lives in the base components

The app ships only inside the iOS/Android Capacitor shell, so every tappable control must meet the native minimum: 44pt on iOS (Material asks for 48dp). Sizes used to be set screen by screen, which let them drift down to 16–36px. Now the base components in `components/ui` own them, and screens never override them.

- **`--spacing-touch` (44px)** in `app/globals.css` is the minimum. It gives `h-touch`, `size-touch`, `min-h-touch` and so on. Default controls use it: Button, Input, InputGroup, Select, NativeSelect, Toggle, menu and select rows, calendar days, the dialog close button.
- **`touch-hitbox`** grows an element's tap area to at least `--spacing-touch` without changing how it looks. It's centred and sized with `max()`, so it fits any size and does nothing on controls that are already big enough. It's in the base classes of Button, Toggle, InputGroupButton, Checkbox, Radio, Switch and TextLink. Smaller looks (`sm`, `xs`, chips, checkboxes) stay small but are still 44px to tap.
- **Screens pick a size or variant prop; they don't set heights.** A look that doesn't exist yet becomes a variant in `components/ui`: Button `fab`, Toggle `chip`, `TextLink` for links in text, `HelpersHeader` for the back-and-title header. ESLint (`no-restricted-syntax` in `eslint.config.mjs`) rejects `h-*`, `size-*`, `min-h-*` and `max-h-*` classes on base controls outside `components/ui`.
- **Text in inputs is at least 16px**, or iOS zooms the page when the input gets focus.

## Considered Options

- **48px everywhere (Material)**: bigger than iOS needs, and makes forms feel heavy. 44px with `touch-hitbox` meets iOS, and the hitbox brings small controls close to 48dp anyway.
- **Making every control visibly 44px**: checkboxes, chips and inline links would look oversized. The hitbox keeps their look and fixes the tap area.
- **Fixed insets per size** (`after:-inset-1` for 36px, `after:-inset-2.5` for 24px): what we had first. Each size needed its own number, and changing a size broke its hitbox. The centred `max()` hitbox needs no numbers.
- **A review checklist instead of a lint rule**: relies on people remembering; the overrides were exactly what crept in before.
