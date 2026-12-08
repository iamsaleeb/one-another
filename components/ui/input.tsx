import * as React from "react";

import { cn } from "@/lib/utils";

// Phone-keyboard defaults by input type, so every field gets the right
// keyboard and autofill without each form remembering to ask: no capital
// letter or autocorrect on an email, the phone pad and contact autofill on
// a phone number, a "Search" return key on a search box. A prop wins. A
// number field says itself whether it takes decimals: `inputMode="numeric"`
// for a count, `"decimal"` for an amount.
const KEYBOARD_DEFAULTS: Partial<
  Record<string, React.InputHTMLAttributes<HTMLInputElement>>
> = {
  email: {
    inputMode: "email",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
  },
  tel: { inputMode: "tel", autoComplete: "tel" },
  url: {
    inputMode: "url",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
  },
  search: { inputMode: "search", enterKeyHint: "search" },
};

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      {...(type ? KEYBOARD_DEFAULTS[type] : undefined)}
      className={cn(
        "border-input selection:bg-primary selection:text-primary-foreground file:text-foreground placeholder:text-muted-foreground dark:bg-input/30 h-11 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  );
}

export { Input };
