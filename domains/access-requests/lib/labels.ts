// A requester as reviewers see them, named or not.
export function requesterName(name: string | null | undefined): string {
  return name || "Someone";
}
