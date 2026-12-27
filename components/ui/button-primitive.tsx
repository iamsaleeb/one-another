"use client";

import * as React from "react";
import { Button as AnimateButton } from "@animate-ui/react/primitives/buttons/button";

const REACT_LAZY_TYPE = Symbol.for("react.lazy");

interface LazyNode {
  $$typeof: symbol;
  _payload: PromiseLike<React.ReactNode>;
}

function isLazyNode(node: unknown): node is LazyNode {
  if (typeof node !== "object" || node === null) return false;
  const lazy = node as Partial<LazyNode>;
  return (
    lazy.$$typeof === REACT_LAZY_TYPE &&
    typeof lazy._payload?.then === "function"
  );
}

// Animate UI's Button, with the child of `asChild` unwrapped first. A child a
// server component passes in (a <Link>, say) can arrive, while the page is
// rendered to HTML, as a lazy reference to an element instead of the element.
// Animate UI's Slot renders nothing for that, so the link was missing from
// the HTML and appeared only once the page hydrated. Radix's Slot unwraps it
// the same way.
export function ButtonPrimitive({
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof AnimateButton>) {
  const child =
    asChild && isLazyNode(children) ? React.use(children._payload) : children;
  return (
    <AnimateButton
      {...({ asChild, ...props, children: child } as React.ComponentProps<
        typeof AnimateButton
      >)}
    />
  );
}
