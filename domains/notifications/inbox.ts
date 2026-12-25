import "server-only";
import { prisma } from "@/lib/db";
import { definitionOf } from "./registry";

export interface InboxNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: unknown;
  sentAt: string;
  readAt: string | null;
}

// Where the next page starts: just past the last row of the one before.
export interface InboxCursor {
  // ISO
  createdAt: string;
  id: string;
}

export interface InboxPage {
  items: InboxNotification[];
  hasMore: boolean;
  nextCursor: InboxCursor | null;
}

export const INBOX_PAGE_SIZE = 20;

// Newest first, keyed on (createdAt, id) rather than an offset, so one that
// arrives between loads neither repeats nor shifts a row. A row that does not
// parse is left out of the page but still counts toward it, so the page
// after it is not lost.
export async function getInboxNotifications(input: {
  userId: string;
  cursor?: InboxCursor;
  limit: number;
}): Promise<InboxPage> {
  const { userId, cursor, limit } = input;
  const after = cursor && new Date(cursor.createdAt);
  const rows = await prisma.notification.findMany({
    where: {
      userId,
      ...(after && {
        OR: [
          { createdAt: { lt: after } },
          { createdAt: after, id: { lt: cursor.id } },
        ],
      }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      type: true,
      data: true,
      createdAt: true,
      readAt: true,
    },
  });
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page.at(-1);

  const items = page.flatMap(({ id, type, data, createdAt, readAt }) => {
    const definition = definitionOf(type);
    const snapshot = definition.snapshot.safeParse(data);
    if (!snapshot.success) {
      console.error(
        `[inbox] Invalid ${type} notification ${id}: ${snapshot.error.message}`
      );
      return [];
    }
    const { title, body, url } = definition.render(snapshot.data);
    return {
      id,
      type,
      title,
      body,
      data: { url },
      sentAt: createdAt.toISOString(),
      readAt: readAt?.toISOString() ?? null,
    };
  });
  return {
    items,
    hasMore,
    nextCursor:
      hasMore && last
        ? { createdAt: last.createdAt.toISOString(), id: last.id }
        : null,
  };
}

export async function markNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
