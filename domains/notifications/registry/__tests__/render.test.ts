/** @jest-environment node */
// Wording only: the recipients' database is never touched.
jest.mock("@/lib/db", () => ({ prisma: {} }));

import { NotificationType } from "@prisma/client";
import { REGISTRY, definitionOf, type DataOf } from "..";

const event = { eventId: "e1", eventTitle: "Camp" };
const reminder = {
  ...event,
  eventDatetime: "2027-01-02T09:00:00.000Z",
  hours: 2,
};

describe("render", () => {
  it("EVENT_REMINDER", () => {
    expect(definitionOf("EVENT_REMINDER").render(reminder)).toEqual({
      title: "Event Reminder",
      body: "Camp starts in 2 hours",
      url: "/events/e1",
    });
  });

  it("EVENT_REMINDER an hour out", () => {
    expect(
      definitionOf("EVENT_REMINDER").render({ ...reminder, hours: 1 })
    ).toMatchObject({ body: "Camp starts in 1 hour" });
  });

  it("NEW_SERIES_SESSION", () => {
    expect(
      definitionOf("NEW_SERIES_SESSION").render({ ...event, seriesId: "s1" })
    ).toEqual({
      title: "New Session Added",
      body: "A new session has been added: Camp",
      url: "/events/e1",
    });
  });

  it("EVENT_CANCELLED", () => {
    expect(definitionOf("EVENT_CANCELLED").render(event)).toEqual({
      title: "Event Cancelled",
      body: "Camp has been cancelled",
      url: "/events/e1",
    });
  });

  it("ROLE_REQUEST_RECEIVED", () => {
    expect(
      definitionOf("ROLE_REQUEST_RECEIVED").render({
        requesterName: "Ann",
        resourceName: "Camp",
        url: "/events/e1/helpers/r1",
      })
    ).toEqual({
      title: "New helper request",
      body: "Ann asked to help with Camp.",
      url: "/events/e1/helpers/r1",
    });
  });

  const outcome = {
    resourceName: "Camp",
    roleLabel: "Event Helper",
    url: "/events/e1",
  };

  it("ROLE_REQUEST_OUTCOME approved", () => {
    expect(
      definitionOf("ROLE_REQUEST_OUTCOME").render({
        ...outcome,
        decision: "APPROVED",
      })
    ).toEqual({
      title: "Request approved",
      body: "Approved as Event Helper for Camp.",
      url: "/events/e1",
    });
  });

  it("ROLE_REQUEST_OUTCOME denied", () => {
    expect(
      definitionOf("ROLE_REQUEST_OUTCOME").render({
        ...outcome,
        decision: "DENIED",
      })
    ).toEqual({
      title: "Request declined",
      body: "Your request to help with Camp was declined.",
      url: "/events/e1",
    });
  });
});

describe("REGISTRY", () => {
  it("has a definition under each type's own key, pushing by default", () => {
    expect(Object.keys(REGISTRY).sort()).toEqual(
      Object.values(NotificationType).sort()
    );
    for (const type of Object.values(NotificationType))
      expect(REGISTRY[type]).toMatchObject({
        type,
        channels: ["PUSH"],
        pushDefault: true,
      });
  });

  it("types each trigger's data from its schema", () => {
    // @ts-expect-error a cancellation is told by eventId
    const wrong: DataOf<"EVENT_CANCELLED"> = { seriesId: "s1" };
    expect(definitionOf("EVENT_CANCELLED").data.safeParse(wrong).success).toBe(
      false
    );
  });

  it("reminds only while the Event has not started", () => {
    const { stillRelevant } = definitionOf("EVENT_REMINDER");
    const start = new Date(reminder.eventDatetime);
    expect(stillRelevant?.(reminder, start)).toBe(false);
    expect(stillRelevant?.(reminder, new Date(start.getTime() - 1000))).toBe(
      true
    );
  });
});
