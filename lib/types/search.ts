export type WhenFilter = "today" | "tomorrow" | "weekend";
export type TypeFilter = "all" | "events" | "churches";

// The most Events, and the most Churches, one search shows.
export const SEARCH_LIMIT = 50;

export const WHEN_OPTIONS: Array<{ value: WhenFilter; label: string }> = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "weekend", label: "This Weekend" },
];

export const TYPE_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "events", label: "Events" },
  { value: "churches", label: "Churches" },
];

export const WHEN_LABELS: Record<WhenFilter, string> = {
  today: "Today",
  tomorrow: "Tomorrow",
  weekend: "This Weekend",
};

export const TYPE_LABELS: Record<string, string> = {
  events: "Events only",
  churches: "Churches only",
};

export const CADENCE_LABELS: Record<string, string> = {
  WEEKLY: "Weekly",
  BIWEEKLY: "Bi-weekly",
  MONTHLY: "Monthly",
  CUSTOM: "Custom",
};
