/** @jest-environment node */
// Wording only: the recipients' database is never touched.
jest.mock("@/lib/db", () => ({ prisma: {} }));

import { NotificationType } from "@prisma/client";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import { REGISTRY, definitionOf, type DataOf } from "..";

const event = { eventId: "e1", eventTitle: "Youth Night" };
const when = {
  eventDatetime: "2026-03-14T08:00:00.000Z",
  timezone: "Australia/Sydney",
};
const reminder = {
  ...event,
  ...when,
  location: "St. Mary Hall",
  hours: 2,
};

describe("render", () => {
  it("EVENT_REMINDER", () => {
    expect(definitionOf("EVENT_REMINDER").render(reminder)).toEqual({
      title: "Youth Night",
      body: "Starts in 2 hours · Sat 14 Mar, 7:00 pm at St. Mary Hall",
      url: "/events/e1",
    });
  });

  it("EVENT_REMINDER an hour out, with no location", () => {
    expect(
      definitionOf("EVENT_REMINDER").render({
        ...reminder,
        hours: 1,
        location: null,
      })
    ).toMatchObject({ body: "Starts in 1 hour · Sat 14 Mar, 7:00 pm" });
  });

  const session = {
    ...when,
    seriesId: "s1",
    seriesTitle: "Book of Acts",
    eventId: "e1",
    eventTitle: "Session 3",
  };

  it("NEW_SERIES_SESSION", () => {
    expect(definitionOf("NEW_SERIES_SESSION").render(session)).toEqual({
      title: "Book of Acts",
      body: "New session: Session 3, Sat 14 Mar, 7:00 pm",
      url: "/events/e1",
    });
  });

  it("NEW_SERIES_SESSION with no start", () => {
    expect(
      definitionOf("NEW_SERIES_SESSION").render({
        ...session,
        eventDatetime: null,
      })
    ).toMatchObject({ body: "New session: Session 3" });
  });

  it("EVENT_CANCELLED", () => {
    expect(
      definitionOf("EVENT_CANCELLED").render({
        ...event,
        reason: "Hall unavailable",
      })
    ).toEqual({
      title: "Youth Night",
      body: "Cancelled: Hall unavailable",
      url: "/events/e1",
    });
  });

  it("EVENT_CANCELLED with no reason", () => {
    expect(
      definitionOf("EVENT_CANCELLED").render({ ...event, reason: null })
    ).toMatchObject({ body: "Cancelled" });
  });

  const changed = {
    ...event,
    time: {
      datetime: when.eventDatetime,
      timezone: when.timezone,
      ends: false,
    },
    location: null,
  };

  it.each([
    ["time", changed, "Now Sat 14 Mar, 7:00 pm"],
    [
      "location",
      { ...changed, time: null, location: "St. Mark Hall" },
      "Now at St. Mark Hall",
    ],
    [
      "time and location",
      { ...changed, location: "St. Mark Hall" },
      "Now Sat 14 Mar, 7:00 pm at St. Mark Hall",
    ],
    [
      "end time only",
      {
        ...changed,
        time: {
          ...changed.time,
          datetime: "2026-03-14T10:00:00.000Z",
          ends: true,
        },
      },
      "Now ends Sat 14 Mar, 9:00 pm",
    ],
    [
      "end time and location",
      {
        ...changed,
        time: {
          ...changed.time,
          datetime: "2026-03-14T10:00:00.000Z",
          ends: true,
        },
        location: "St. Mark Hall",
      },
      "Now ends Sat 14 Mar, 9:00 pm at St. Mark Hall",
    ],
  ])("EVENT_CHANGED: %s", (_, snapshot, body) => {
    expect(definitionOf("EVENT_CHANGED").render(snapshot)).toEqual({
      title: "Youth Night",
      body,
      url: "/events/e1",
    });
  });

  const backOn = {
    ...event,
    datetime: when.eventDatetime,
    timezone: when.timezone,
  };

  it("EVENT_BACK_ON", () => {
    expect(definitionOf("EVENT_BACK_ON").render(backOn)).toEqual({
      title: "Youth Night",
      body: "Back on · Sat 14 Mar, 7:00 pm",
      url: "/events/e1",
    });
  });

  it("EVENT_BACK_ON with no start", () => {
    expect(
      definitionOf("EVENT_BACK_ON").render({ ...backOn, datetime: null })
    ).toMatchObject({ body: "Back on" });
  });

  it("SERIES_CANCELLED", () => {
    const cancelled = { seriesId: "s1", seriesTitle: "Book of Acts" };
    const { render } = definitionOf("SERIES_CANCELLED");
    expect(render({ ...cancelled, reason: "No leader" })).toEqual({
      title: "Book of Acts",
      body: "Cancelled: No leader",
      url: "/series/s1",
    });
    expect(render({ ...cancelled, reason: null })).toMatchObject({
      body: "Cancelled",
    });
  });

  it("SERIES_BACK_ON", () => {
    expect(
      definitionOf("SERIES_BACK_ON").render({
        seriesId: "s1",
        seriesTitle: "Book of Acts",
      })
    ).toEqual({
      title: "Book of Acts",
      body: "Back on",
      url: "/series/s1",
    });
  });

  const added = {
    id: "e1",
    title: "Youth Night",
    datetime: when.eventDatetime,
    timezone: when.timezone,
    newSeries: null,
  };
  const series = { ...added, newSeries: { id: "s1", title: "Book of Acts" } };

  it.each([
    [
      "one Event",
      [added],
      "New event: Youth Night, Sat 14 Mar, 7:00 pm",
      "/events/e1",
    ],
    ["a new series", [series], "New series: Book of Acts", "/series/s1"],
    ["several", [added, series, added], "3 new events", "/churches/c1"],
  ])("CHURCH_NEW_EVENTS: %s", (_, events, body, url) => {
    expect(
      definitionOf("CHURCH_NEW_EVENTS").render({
        churchId: "c1",
        churchName: "St. Mary",
        events,
      })
    ).toEqual({ title: "St. Mary", body, url });
  });

  it.each([
    [["Mark Girgis"], 1, "Mark Girgis registered · 14 going"],
    [
      ["Mark Girgis", "Sara Hanna"],
      2,
      "Mark Girgis and Sara Hanna registered · 14 going",
    ],
    [
      ["Mark Girgis", "Sara Hanna"],
      3,
      "Mark Girgis and 2 others registered · 14 going",
    ],
  ])("EVENT_REGISTRATIONS: %s of %s", (joined, joinedCount, body) => {
    expect(
      definitionOf("EVENT_REGISTRATIONS").render({
        ...event,
        joined,
        joinedCount,
        goingCount: 14,
      })
    ).toEqual({ title: "Youth Night", body, url: "/events/e1" });
  });

  it("ROLE_REQUEST_RECEIVED", () => {
    expect(
      definitionOf("ROLE_REQUEST_RECEIVED").render({
        requesterName: "Mark Girgis",
        resourceName: "St. Mary Youth",
        url: "/organisers/o1/helpers/r1",
      })
    ).toEqual({
      title: "St. Mary Youth",
      body: "Mark Girgis asked to help",
      url: "/organisers/o1/helpers/r1",
    });
  });

  const outcome = {
    resourceName: "St. Mary Youth",
    roleLabel: ROLE_LABELS.ORGANISER_TEAM,
    url: "/organisers/o1",
  };

  it.each([
    ["ORGANISER_TEAM", "You're now an Organiser Team member"],
    ["CHURCH_TEAM", "You're now a Church Team member"],
    ["SERIES_HELPER", "You're now a Series Helper"],
    ["EVENT_MANAGER", "You're now an Event Manager"],
  ] as const)("ROLE_REQUEST_OUTCOME approved as %s", (role, body) => {
    expect(
      definitionOf("ROLE_REQUEST_OUTCOME").render({
        ...outcome,
        roleLabel: ROLE_LABELS[role],
        decision: "APPROVED",
      })
    ).toEqual({ title: "St. Mary Youth", body, url: "/organisers/o1" });
  });

  it("ROLE_GRANTED", () => {
    expect(definitionOf("ROLE_GRANTED").render(outcome)).toEqual({
      title: "St. Mary Youth",
      body: "You're now an Organiser Team member",
      url: "/organisers/o1",
    });
  });

  it("ROLE_REMOVED", () => {
    expect(definitionOf("ROLE_REMOVED").render(outcome)).toEqual({
      title: "St. Mary Youth",
      body: "You're no longer an Organiser Team member",
      url: "/organisers/o1",
    });
  });

  it("ROLE_REQUEST_OUTCOME denied", () => {
    expect(
      definitionOf("ROLE_REQUEST_OUTCOME").render({
        ...outcome,
        decision: "DENIED",
      })
    ).toEqual({
      title: "St. Mary Youth",
      body: "Your request wasn't approved",
      url: "/organisers/o1",
    });
  });

  it("CONTENT_REMOVED", () => {
    expect(
      definitionOf("CONTENT_REMOVED").render({
        name: "Youth Night",
        reason: "Not a real event",
        url: "/events/e1",
      })
    ).toEqual({
      title: "Youth Night",
      body: "Removed: Not a real event",
      url: "/events/e1",
    });
  });

  it("NUDGE_SAVED_NOT_JOINED", () => {
    expect(
      definitionOf("NUDGE_SAVED_NOT_JOINED").render({ ...event, ...when })
    ).toEqual({
      title: "Youth Night",
      body: "Tomorrow, 7:00 pm · are you going?",
      url: "/events/e1",
    });
  });

  it("NUDGE_DRAFT_UNPUBLISHED", () => {
    expect(definitionOf("NUDGE_DRAFT_UNPUBLISHED").render(event)).toEqual({
      title: "Youth Night",
      body: "Still a draft · publish it when you're ready",
      url: "/events/e1/edit",
    });
  });

  it("NUDGE_REQUESTS_WAITING", () => {
    expect(
      definitionOf("NUDGE_REQUESTS_WAITING").render({
        requesterName: "Mark Girgis",
        resourceName: "St. Mary Youth",
        url: "/x",
      })
    ).toEqual({
      title: "St. Mary Youth",
      body: "Mark Girgis is still waiting for an answer",
      url: "/x",
    });
  });

  it("NUDGE_GET_STARTED", () => {
    expect(definitionOf("NUDGE_GET_STARTED").render({})).toEqual({
      title: "Find your church",
      body: "Follow a church to see its events",
      url: "/churches",
    });
  });
});

describe("REGISTRY", () => {
  it("has a definition under each type's own key, pushing by default", () => {
    // Registrations are inbox only until someone asks for the push.
    const inboxOnly: NotificationType[] = ["EVENT_REGISTRATIONS"];
    expect(Object.keys(REGISTRY).sort()).toEqual(
      Object.values(NotificationType).sort()
    );
    for (const type of Object.values(NotificationType))
      expect(REGISTRY[type]).toMatchObject({
        type,
        channels: ["PUSH"],
        pushDefault: !inboxOnly.includes(type),
      });
  });

  it("types each trigger's data from its schema", () => {
    // @ts-expect-error a cancellation is told by eventId
    const wrong: DataOf<"EVENT_CANCELLED"> = { seriesId: "s1" };
    expect(definitionOf("EVENT_CANCELLED").data.safeParse(wrong).success).toBe(
      false
    );
  });

  it("nudges a saver only while the Event has not started", () => {
    const { stillRelevant } = definitionOf("NUDGE_SAVED_NOT_JOINED");
    const start = new Date(when.eventDatetime);
    const nudge = { ...event, ...when };
    expect(stillRelevant?.(nudge, start)).toBe(false);
    expect(stillRelevant?.(nudge, new Date(start.getTime() - 1000))).toBe(true);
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
