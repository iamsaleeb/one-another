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

export async function getInboxNotifications(input: {
  userId: string;
  page: number;
  pageSize: number;
}): Promise<InboxNotification[]> {
  const { userId, page, pageSize } = input;
  const rows = await prisma.notification.findMany({
    where: { userId },
    // The id settles ties, so pages don't overlap.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      type: true,
      data: true,
      createdAt: true,
      readAt: true,
    },
  });
  return rows.flatMap(({ id, type, data, createdAt, readAt }) => {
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
}

export async function markNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
