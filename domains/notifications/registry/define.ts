import type { DeliveryChannel, NotificationType } from "@prisma/client";
import type { z } from "zod";
import type { Db } from "@/lib/db";

export interface Rendered {
  title: string;
  body: string;
  url: string;
}

// The settings screen's sections, in the order it lists them.
export const NOTIFICATION_GROUPS = [
  { key: "your-events", label: "Your events" },
  { key: "following", label: "Churches you follow & series you save" },
  { key: "running", label: "Events you run" },
  { key: "roles", label: "Your roles" },
  { key: "platform", label: "Platform" },
] as const;

export type NotificationGroup = (typeof NOTIFICATION_GROUPS)[number]["key"];

// Everything about one notification type: who hears, what an inbox row keeps,
// and how that reads. Methods, not function properties, so that definitions
// with different snapshots fit one registry.
export interface NotificationDefinition<D, S> {
  type: NotificationType;
  group: NotificationGroup;
  label: string;
  description: string;
  // The trigger's data.
  data: z.ZodType<D>;
  // What an inbox row stores.
  snapshot: z.ZodType<S>;
  recipients(
    db: Db,
    t: { key: string; data: D; fireAt: Date }
  ): Promise<string[]>;
  // Null: nothing to say (e.g. the Event is gone).
  snapshotFor(db: Db, data: D): Promise<S | null>;
  render(s: S): Rendered;
  channels: readonly DeliveryChannel[];
  pushDefault: boolean;
  // How a repeat trigger() for a still pending key combines: "replace" (when
  // omitted) takes the new data and fireAt, "debounce" keeps the data and takes
  // the new fireAt, "window" keeps both.
  batch?: "replace" | "debounce" | "window";
  // Whether it is still worth sending; always, when omitted.
  stillRelevant?(s: S, now: Date): boolean;
  preferenceConfig?: {
    hoursBeforeEvent: {
      label: string;
      options: readonly number[];
      optionLabels: Record<number, string>;
      default: number;
    };
  };
}

// What the settings screen shows of a type, plain enough to pass to the client.
export type NotificationTypeInfo = Pick<
  NotificationDefinition<unknown, unknown>,
  | "type"
  | "group"
  | "label"
  | "description"
  | "pushDefault"
  | "preferenceConfig"
>;

export function defineNotification<D, S>(
  d: NotificationDefinition<D, S>
): NotificationDefinition<D, S> {
  return d;
}
