import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Base controls that own their touch size (ADR 0004).
const TOUCH_CONTROLS = [
  "AlertDialogAction",
  "AlertDialogCancel",
  "Button",
  "Checkbox",
  "DialogClose",
  "DropdownMenuCheckboxItem",
  "DropdownMenuItem",
  "DropdownMenuRadioItem",
  "DropdownMenuSubTrigger",
  "Input",
  "InputGroup",
  "InputGroupButton",
  "InputGroupInput",
  "InputOTPSlot",
  "Item",
  "NativeSelect",
  "RadioGroupItem",
  "SelectItem",
  "SelectTrigger",
  "Switch",
  "TabsList",
  "TabsTrigger",
  "TextLink",
  "Toggle",
  "ToggleGroupItem",
];

const eslintConfig = defineConfig([
  // ── Base configs ────────────────────────────────────────────────────────────
  // core-web-vitals: Next.js + React + React Hooks rules, CWV errors
  // typescript:      @typescript-eslint/recommended rules via typescript parser
  ...nextVitals,
  ...nextTs,

  // ── Best-practice overrides & additions ─────────────────────────────────────
  {
    rules: {
      // ── TypeScript ──────────────────────────────────────────────────────────

      // Enforce `import type` for type-only imports — better tree-shaking and
      // clearer intent; inline style works with verbatimModuleSyntax
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],

      // Prefer `interface` for object-type declarations — more extensible and
      // produces clearer error messages than type aliases
      "@typescript-eslint/consistent-type-definitions": ["warn", "interface"],

      // Disallow `any` — forces proper typing; warn rather than error to allow
      // gradual adoption
      "@typescript-eslint/no-explicit-any": "warn",

      // Unused vars: override the base rule with underscore-prefix opt-out so
      // intentional unused params (_prevState, _event, etc.) are allowed
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],

      // Consistent array-type syntax: prefer `string[]` over `Array<string>`
      // for simple types, but allow `Array<T>` for complex generics
      "@typescript-eslint/array-type": ["warn", { default: "array-simple" }],

      // Disallow non-null assertions (`!`) — they bypass the type checker and
      // can cause runtime crashes; use proper narrowing instead
      "@typescript-eslint/no-non-null-assertion": "error",

      // ── React ───────────────────────────────────────────────────────────────

      // Exhaustive hook dependencies — prevents stale closure bugs in
      // useEffect, useCallback, useMemo, etc. Error because missing deps are
      // real bugs, not just style issues
      "react-hooks/exhaustive-deps": "error",

      // Self-close components that have no children — cleaner JSX
      "react/self-closing-comp": ["warn", { component: true, html: false }],

      // Avoid array-index keys in lists — can cause reconciliation/state bugs
      // when items are reordered or removed
      "react/no-array-index-key": "warn",

      // ── General JavaScript best practices ───────────────────────────────────

      // Require strict equality (===) everywhere; allow `== null` shorthand for
      // null/undefined checks
      eqeqeq: ["error", "always", { null: "ignore" }],

      // No console.log in source code — use a proper logger or remove debug
      // output before committing; .warn and .error are allowed
      "no-console": ["warn", { allow: ["warn", "error"] }],

      // Always use const when the variable is never reassigned
      "prefer-const": "error",

      // Ban `var` — use `const` or `let` instead
      "no-var": "error",

      // Prefer template literals over string concatenation
      "prefer-template": "warn",

      // Prevent importing the same module twice in one file
      "no-duplicate-imports": "error",
    },
  },

  // ── Permissions ─────────────────────────────────────────────────────────────
  // systemAbility() bypasses every permission check. Only callers with no
  // user session (cron, background workers, seed) may use it. See ADR 0001.
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/system-ability",
                "@/domains/roles/lib/system-ability",
              ],
              message:
                "systemAbility() is only for cron, workers and seed. Use getAbility() for requests.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "app/api/cron/**",
      "domains/notifications/**",
      "domains/roles/lib/**",
      "**/__tests__/**",
      "prisma/seed.ts",
      "scripts/**",
    ],
    rules: {
      "no-restricted-imports": "off",
    },
  },

  // ── Touch sizing ────────────────────────────────────────────────────────────
  // Base controls own their sizes, so every tappable control stays at least
  // 44px (ADR 0004). Pick a size/variant prop, or add one in components/ui,
  // instead of overriding height or size with a class.
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        ...[
          "Literal[value=/(^|\\s)(h|size|min-h|max-h)-(\\d|\\[|touch)/]",
          "TemplateElement[value.raw=/(^|\\s)(h|size|min-h|max-h)-(\\d|\\[|touch)/]",
        ].map((classes) => ({
          selector: `JSXOpeningElement[name.name=/^(${TOUCH_CONTROLS.join("|")})$/] > JSXAttribute[name.name="className"] ${classes}`,
          message:
            "Don't override a base control's height or size: use its size/variant prop, or add one in components/ui (ADR 0004).",
        })),
        // Card spacing comes from its size prop. Card's own padding and gap,
        // and its parts' padding, can't be set from a screen; laying out a
        // CardContent's children with flex and gap is fine.
        ...[
          ["Card", "(p|px|py|pt|pb|pl|pr|gap)"],
          ["CardHeader|CardContent|CardFooter", "(p|px|py|pt|pb|pl|pr)"],
        ].flatMap(([components, utilities]) =>
          [
            `Literal[value=/(^|\\s)${utilities}-\\S/]`,
            `TemplateElement[value.raw=/(^|\\s)${utilities}-\\S/]`,
          ].map((classes) => ({
            selector: `JSXOpeningElement[name.name=/^(${components})$/] > JSXAttribute[name.name="className"] ${classes}`,
            message:
              "Don't set a Card's padding or gap with a class: use its size prop (default, sm, flush), or add one in components/ui/card.tsx.",
          }))
        ),
        {
          // Badge and Avatar are overflow-hidden, which clips a control's
          // touch-hitbox to their small box.
          selector: `JSXElement[openingElement.name.name=/^(Badge|Avatar)$/] JSXOpeningElement[name.name=/^(${TOUCH_CONTROLS.join("|")})$/]`,
          message:
            "Don't put a control inside a Badge or Avatar: their overflow-hidden clips its tap area. Make the control the outer element (ADR 0004).",
        },
      ],
    },
  },

  // ── Script overrides ────────────────────────────────────────────────────────
  // Node.js scripts (cron workers, seeder, etc.) legitimately write to stdout
  // and run outside the browser bundle, so console.log is appropriate here.
  {
    files: ["scripts/**"],
    rules: {
      "no-console": "off",
    },
  },

  // Jest setup for the db project runs outside the bundler, as CommonJS.
  {
    files: ["test/db/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },

  // ── Ignored paths ────────────────────────────────────────────────────────────
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Jest config must use CJS require()
    "jest.config.js",
    // Generated coverage report
    "coverage/**",
    // Prisma generated client
    "node_modules/**",
    // shadcn/ui primitives — third-party generated components, not authored by us
    "components/ui/**",
    // Android/native build output
    "android/**",
  ]),
]);

export default eslintConfig;
