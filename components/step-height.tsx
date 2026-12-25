import { AutoHeight } from "@animate-ui/react/primitives/effects/auto-height";

// Glides to the height of the step it holds. It clips what it holds, so its
// padding leaves room for focus rings and for tap areas larger than their
// control; the margin takes that room back from the layout.
export function StepHeight({
  step,
  children,
}: {
  // Which step is showing.
  step: React.Key;
  children: React.ReactNode;
}) {
  return (
    <AutoHeight
      data-slot="step-height"
      deps={[step]}
      className="-mx-1 -my-3 px-1 py-3"
    >
      {children}
    </AutoHeight>
  );
}
