import type { NotificationType } from "@prisma/client";
import type { z } from "zod";
import {
  NOTIFICATION_GROUPS,
  type NotificationDefinition,
  type NotificationTypeInfo,
} from "./define";
import { churchNewEvents } from "./church-new-events";
import { contentRemoved } from "./content-removed";
import { contentReported } from "./content-reported";
import { eventBackOn } from "./event-back-on";
import { eventCancelled } from "./event-cancelled";
import { eventChanged } from "./event-changed";
import { eventRegistrations } from "./event-registrations";
import { eventReminder } from "./event-reminder";
import { newSeriesSession } from "./new-series-session";
import { nudgeDraftUnpublished } from "./nudge-draft-unpublished";
import { nudgeGetStarted } from "./nudge-get-started";
import { nudgeRequestsWaiting } from "./nudge-requests-waiting";
import { nudgeSavedNotJoined } from "./nudge-saved-not-joined";
import { seriesBackOn } from "./series-back-on";
import { seriesCancelled } from "./series-cancelled";
import { roleGranted } from "./role-granted";
import { roleRemoved } from "./role-removed";
import { roleRequestOutcome } from "./role-request-outcome";
import { roleRequestReceived } from "./role-request-received";

export { NOTIFICATION_GROUPS } from "./define";
export type {
  NotificationDefinition,
  NotificationGroup,
  NotificationTypeInfo,
  Rendered,
} from "./define";

const definitions = {
  EVENT_REMINDER: eventReminder,
  NEW_SERIES_SESSION: newSeriesSession,
  EVENT_CANCELLED: eventCancelled,
  EVENT_CHANGED: eventChanged,
  EVENT_BACK_ON: eventBackOn,
  SERIES_CANCELLED: seriesCancelled,
  SERIES_BACK_ON: seriesBackOn,
  CHURCH_NEW_EVENTS: churchNewEvents,
  EVENT_REGISTRATIONS: eventRegistrations,
  ROLE_REQUEST_RECEIVED: roleRequestReceived,
  ROLE_REQUEST_OUTCOME: roleRequestOutcome,
  ROLE_GRANTED: roleGranted,
  ROLE_REMOVED: roleRemoved,
  NUDGE_SAVED_NOT_JOINED: nudgeSavedNotJoined,
  NUDGE_DRAFT_UNPUBLISHED: nudgeDraftUnpublished,
  NUDGE_REQUESTS_WAITING: nudgeRequestsWaiting,
  NUDGE_GET_STARTED: nudgeGetStarted,
  CONTENT_REMOVED: contentRemoved,
  CONTENT_REPORTED: contentReported,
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

// In the order the settings screen lists them. Only platform admins ever get
// the platform's own.
export function notificationTypes({
  platformAdmin = false,
}: { platformAdmin?: boolean } = {}): NotificationTypeInfo[] {
  return NOTIFICATION_GROUPS.filter(
    ({ key }) => platformAdmin || key !== "platform"
  )
    .flatMap(({ key }) =>
      Object.values(REGISTRY).filter((d) => d.group === key)
    )
    .map(
      ({ type, group, label, description, pushDefault, preferenceConfig }) => ({
        type,
        group,
        label,
        description,
        pushDefault,
        preferenceConfig,
      })
    );
}
