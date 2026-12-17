export type InboxFilter = "all" | "unread";

export const isInboxFilter = (v: string): v is InboxFilter =>
  v === "all" || v === "unread";
