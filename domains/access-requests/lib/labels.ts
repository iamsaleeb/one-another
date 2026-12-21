export const ROLE_LABELS: Record<string, string> = {
  EVENT_EDITOR: "Event Editor",
  SERIES_SESSION_CREATOR: "Session Creator",
  CHURCH_EVENT_CREATOR: "Event Creator",
  ORGANISER_EVENT_CREATOR: "Event Creator",
};

// A requester as reviewers see them, named or not.
export function requesterName(name: string | null | undefined): string {
  return name || "Someone";
}
