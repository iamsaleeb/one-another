"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { updateTag, revalidatePath } from "next/cache";
import type { NotificationType } from "@prisma/client";
import { REGISTRY } from "../registry";
import { notificationPreferenceSchema } from "../validations/preferences";
import { inboxCursorSchema } from "../validations/inbox";
import {
  markNotificationsRead,
  getInboxNotifications,
  INBOX_PAGE_SIZE,
  type InboxCursor,
  type InboxPage,
} from "../inbox";
import { getStoredNotificationPreferences } from "@/domains/profile/actions/data";

export type NotificationPreferenceMap = {
  [K in NotificationType]: {
    enabled: boolean;
    config: K extends "EVENT_REMINDER"
      ? { hoursBeforeEvent: number }
      : undefined;
  };
};

/**
 * Get the current user's notification preferences, merged with registry defaults.
 * Absent record = the type's pushDefault.
 */
export async function getNotificationPreferencesAction(): Promise<NotificationPreferenceMap> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const stored = await getStoredNotificationPreferences(session.user.id);

  const storedMap = Object.fromEntries(stored.map((p) => [p.type, p]));

  return Object.fromEntries(
    (Object.keys(REGISTRY) as NotificationType[]).map((key) => {
      const stored = storedMap[key];
      const typeConfig = REGISTRY[key].preferenceConfig;

      const defaultConfig = typeConfig
        ? { hoursBeforeEvent: typeConfig.hoursBeforeEvent.default }
        : undefined;

      const storedConfig = stored?.config as Record<string, unknown> | null;
      const resolvedConfig = defaultConfig
        ? {
            hoursBeforeEvent:
              typeof storedConfig?.hoursBeforeEvent === "number"
                ? storedConfig.hoursBeforeEvent
                : defaultConfig.hoursBeforeEvent,
          }
        : undefined;

      return [
        key,
        {
          enabled: stored ? stored.enabled : REGISTRY[key].pushDefault,
          config: resolvedConfig,
        },
      ];
    })
  ) as NotificationPreferenceMap;
}

/**
 * Update (upsert) a single notification preference for the current user.
 * Reminders need nothing more: each reads the preference as it fires.
 */
export async function updateNotificationPreferenceAction(
  type: NotificationType,
  enabled: boolean,
  config?: Record<string, unknown>
): Promise<{ error?: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const parsed = notificationPreferenceSchema.safeParse({
    type,
    enabled,
    config,
  });
  if (!parsed.success) {
    return { error: "Invalid notification preference" };
  }
  const pref = parsed.data;

  const userId = session.user.id;
  const { pushDefault, preferenceConfig } = REGISTRY[pref.type];
  const isDefault =
    pref.enabled === pushDefault &&
    (!pref.config ||
      pref.config.hoursBeforeEvent ===
        preferenceConfig?.hoursBeforeEvent.default);
  if (isDefault) {
    // A missing row already means this. deleteMany is a no-op when absent.
    await prisma.notificationPreference.deleteMany({
      where: { userId, type: pref.type },
    });
  } else {
    // A choice or a config (e.g. hoursBeforeEvent) that differs from the
    // default needs to be remembered.
    const { type, enabled, config } = pref;
    await prisma.notificationPreference.upsert({
      where: { userId_type: { userId, type } },
      update: { enabled, config },
      create: { userId, type, enabled, config },
    });
  }

  updateTag(`user-notifications-${userId}`);
  return {};
}

export async function markReadAction(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  await markNotificationsRead(session.user.id);
  updateTag(`user-notifications-${session.user.id}`);
  revalidatePath("/", "layout");
}

export async function loadMoreNotificationsAction(
  cursor: InboxCursor
): Promise<InboxPage> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return getInboxNotifications({
    userId: session.user.id,
    cursor: inboxCursorSchema.parse(cursor),
    limit: INBOX_PAGE_SIZE,
  });
}
