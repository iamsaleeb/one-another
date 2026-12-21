import type { SearchParams } from "@/lib/validations/search";

// The Home page URL for a search. Where the user is never goes in it (see
// ADR 0004); how far to look is kept on the device.
export function searchUrl({
  q,
  type,
  when,
  category,
  following,
}: SearchParams): string {
  const params = new URLSearchParams();
  if (q?.trim()) params.set("q", q.trim());
  // What to list only applies to words searched for, like its chip.
  if (q?.trim() && type !== "all") params.set("type", type);
  if (category) params.set("category", category);
  if (when) params.set("when", when);
  if (following) params.set("following", "1");
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}
