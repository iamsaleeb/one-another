"use client";

import { useLayoutEffect } from "react";
import { PageTransition } from "@/components/animate-ui/components/page-transition";
import { announcePageShown } from "@/lib/go-back";

// Runs each time its page appears, including when Next.js brings back one it
// kept hidden.
function PageShown() {
  useLayoutEffect(announcePageShown, []);
  return null;
}

/**
 * Animates one screen into the next. Every `template.tsx` under `app/(app)` is
 * this: Next.js gives a template a new key when the segment below it changes,
 * which is what makes the old screen leave and the new one arrive. A segment
 * with more than one screen under it needs its own `template.tsx`.
 */
export function PageTemplate({ children }: { children: React.ReactNode }) {
  return (
    <PageTransition effect="slide">
      <PageShown />
      {children}
    </PageTransition>
  );
}
