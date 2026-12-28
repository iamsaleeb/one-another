import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    // Tokens of app/globals.css, so h-touch replaces h-9 and the reverse.
    theme: { spacing: ["touch"] },
    classGroups: {
      shadow: ["shadow-card", "shadow-floating"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(
  name?: string | null,
  email?: string | null
): string {
  if (name) {
    const [first = "", ...rest] = name.trim().split(/\s+/);
    const last = rest.at(-1);
    if (last) return (first.charAt(0) + last.charAt(0)).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }
  if (email) return email.charAt(0).toUpperCase();
  return "?";
}
