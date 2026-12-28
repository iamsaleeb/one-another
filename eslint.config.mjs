import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";
import tseslint from "typescript-eslint";

const TAILWIND_COLOURS =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

// Controls in components/ui that own their touch size (ADR 0006).
const TOUCH_CONTROLS = [
  "AlertDialogAction",
  "AlertDialogCancel",
  "Button",
  "Checkbox",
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
].join("|");

// Bans the strings that match a pattern, wherever `within` selects.
function classRule(pattern, message, within = "") {
  return [
    { selector: `${within}Literal[value=/${pattern}/]`, message },
    { selector: `${within}TemplateElement[value.raw=/${pattern}/]`, message },
  ];
}

const eslintConfig = defineConfig([
  // ── Base configs ────────────────────────────────────────────────────────────
  // core-web-vitals: Next.js + React + React Hooks rules, CWV errors
  // typescript:      @typescript-eslint/recommended rules via typescript parser
  ...nextVitals,
  ...nextTs,

  // ── Type-aware presets ──────────────────────────────────────────────────────
  // typescript-eslint's own, which read TypeScript's types and so catch what
  // syntax alone can't. Before our rules, so that ours win. next's typescript
  // config has only the rules that need no types.
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [
      tseslint.configs.recommendedTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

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

      // Prevent importing the same module twice in one file, except once for
      // its types: a default import can't be marked `type` beside a value
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    },
  },

  // ── Type-aware rules ────────────────────────────────────────────────────────
  // Where we differ from the presets above, or go further.
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // Async functions where the caller ignores the promise. JSX handlers
      // such as onClick and onSubmit are allowed: that is how React uses them
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],

      // Off: an async function without `await` is often the shape a caller or
      // an interface asks for
      "@typescript-eslint/require-await": "off",

      // `||` stays for text and flags: a field left empty is "", which has to
      // count as missing, and `??` would keep it
      "@typescript-eslint/prefer-nullish-coalescing": [
        "error",
        { ignorePrimitives: { string: true, boolean: true } },
      ],

      // Off: it asks for the `!` that no-non-null-assertion bans
      "@typescript-eslint/non-nullable-type-assertion-style": "off",

      // Off: ours are no-ops on purpose, such as an unsubscribe with nothing
      // to undo
      "@typescript-eslint/no-empty-function": "off",

      // A new union member must be handled in every switch, or by its default
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],

      "@typescript-eslint/no-deprecated": "error",
    },
  },
  {
    // Mocks and parsed responses are `any` by nature.
    files: ["**/__tests__/**", "**/__mocks__/**", "test/**", "e2e/**"],
    rules: {
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      // expect(mock.method) only looks at the mock.
      "@typescript-eslint/unbound-method": "off",
      // `!` on something missing fails the test, which is what we want.
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },

  // ── Accessibility ───────────────────────────────────────────────────────────
  // eslint-config-next registers the plugin but turns on only six of its rules.
  {
    files: ["**/*.tsx"],
    ignores: ["**/__tests__/**"],
    rules: jsxA11y.flatConfigs.recommended.rules,
  },

  // ── Theme ───────────────────────────────────────────────────────────────────
  // The look of the app lives in app/globals.css and components/ui, not on
  // screens. See ADR 0005.
  {
    files: ["app/**/*.tsx", "components/**/*.tsx", "domains/**/*.tsx"],
    ignores: ["**/__tests__/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...classRule(
          "(^|[\\s:])dark:",
          "There is one theme: remove the dark: class (ADR 0005)."
        ),
        ...classRule(
          `[-](${TAILWIND_COLOURS})-[0-9]+`,
          "Use a colour from app/globals.css, such as text-primary, or a tone from lib/tones.ts (ADR 0005)."
        ),
        ...classRule(
          "[-]\\[[^\\]]*#[0-9a-fA-F]{3}",
          "Don't write a colour in a class: add a token to app/globals.css (ADR 0005)."
        ),
        ...[
          ["Card", "p|px|py|pt|pb|pl|pr|gap"],
          ["CardHeader|CardContent|CardFooter", "p|px|py|pt|pb|pl|pr"],
        ].flatMap(([components, utilities]) =>
          classRule(
            `(^|\\s)(${utilities})-[a-z0-9]`,
            "A Card's spacing comes from its size prop: default, padded or flush (ADR 0005).",
            `JSXOpeningElement[name.name=/^(${components})$/] > JSXAttribute[name.name='className'] `
          )
        ),
        ...classRule(
          "(^|\\s)(h|size|min-h|max-h)-([0-9]|\\[|\\(|touch|auto|fit|min|max|px)",
          "A control's height comes from its size prop, so it stays 44px to tap (ADR 0006).",
          `JSXOpeningElement[name.name=/^(${TOUCH_CONTROLS})$/] > JSXAttribute[name.name='className'] `
        ),
        ...[
          // Inside an element without asChild, or not inside one at all.
          "JSXElement:not(:has(> JSXOpeningElement:has(> JSXAttribute[name.name='asChild'])))",
          ":not(JSXElement)",
        ].map((parent) => ({
          selector: `${parent} > JSXElement > JSXOpeningElement[name.name='button']`,
          message:
            "Use Button, or a component with asChild around the button, so it is 44px to tap (ADR 0006).",
        })),
        {
          selector: `JSXElement[openingElement.name.name=/^(Badge|Avatar)$/] JSXOpeningElement[name.name=/^(${TOUCH_CONTROLS})$/]`,
          message:
            "A Badge or Avatar clips the tap area of a control inside it: put the control outside (ADR 0006).",
        },
      ],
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

  // ── Script overrides ────────────────────────────────────────────────────────
  // Node.js scripts (cron workers, seeder, etc.) legitimately write to stdout
  // and run outside the browser bundle, so console.log is appropriate here.
  {
    files: ["scripts/**", "test/console-guard.ts"],
    rules: {
      "no-console": "off",
    },
  },

  // Jest setup for the db project and the e2e runner run outside the bundler,
  // as CommonJS.
  {
    files: ["test/db/*.js", "e2e/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },

  // Turns off any rule that would argue with Prettier. Last, to have the say.
  prettier,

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
    // Playwright output and saved sign-ins
    "playwright-report/**",
    "test-results/**",
    "e2e/.auth/**",
    // Prisma generated client
    "node_modules/**",
    // Animate UI icons, as downloaded. page-transition.tsx is linted: we changed it
    "components/animate-ui/icons/**",
    // Android/native build output
    "android/**",
  ]),
]);

export default eslintConfig;
