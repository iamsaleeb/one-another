// The reminder offset, apart from preferences.ts: that reads the registry, and
// the registry needs these.

export const DEFAULT_HOURS_BEFORE_EVENT = 2;

// The offset a preference's config asks for, the default if it names none.
export function hoursFrom(config: unknown): number {
  if (config && typeof config === "object" && !Array.isArray(config)) {
    const h = (config as Record<string, unknown>).hoursBeforeEvent;
    if (typeof h === "number") return h;
  }
  return DEFAULT_HOURS_BEFORE_EVENT;
}
