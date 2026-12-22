import type { NotificationType } from "@prisma/client";
import type { z } from "zod";
import type { NotificationDefinition, NotificationTypeInfo } from "./define";
import { eventCancelled } from "./event-cancelled";
import { eventReminder } from "./event-reminder";
import { newSeriesSession } from "./new-series-session";
import { roleRequestOutcome } from "./role-request-outcome";
import { roleRequestReceived } from "./role-request-received";

export type {
  NotificationDefinition,
  NotificationTypeInfo,
  Rendered,
} from "./define";

const definitions = {
  EVENT_REMINDER: eventReminder,
  NEW_SERIES_SESSION: newSeriesSession,
  EVENT_CANCELLED: eventCancelled,
  ROLE_REQUEST_RECEIVED: roleRequestReceived,
  ROLE_REQUEST_OUTCOME: roleRequestOutcome,
} satisfies Record<NotificationType, unknown>;

// What each type's trigger carries.
export type DataOf<T extends NotificationType> = z.infer<
  (typeof definitions)[T]["data"]
>;

export const REGISTRY: {
  [T in NotificationType]: NotificationDefinition<DataOf<T>, unknown>;
} = definitions;

export function definitionOf<T extends NotificationType>(
  type: T
): NotificationDefinition<DataOf<T>, unknown> {
  return REGISTRY[type];
}

// In the order the settings screen lists them.
export function notificationTypes(): NotificationTypeInfo[] {
  return Object.values(REGISTRY).map(
    ({ type, label, description, preferenceConfig }) => ({
      type,
      label,
      description,
      preferenceConfig,
    })
  );
}
