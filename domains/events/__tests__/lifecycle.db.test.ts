jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));
// Real triggers, with one function we can make fail to prove rollback.
jest.mock("@/domains/notifications/triggers", () => {
  const actual = jest.requireActual("@/domains/notifications/triggers");
  return { ...actual, trigger: jest.fn(actual.trigger) };
});

import { createPrismaAbility } from "@casl/prisma";
import { updateTag } from "next/cache";
import { prisma, type Db } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import { trigger } from "@/domains/notifications/triggers";
import type { AppAbility } from "@/domains/roles/lib/ability";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import {
  alterCategory,
  restoreCategories,
  seasonNotToday,
} from "@/test/categories";
import { audienceIds } from "../audience";
import type { CreateEventInput } from "../validations/event";
import {
  attendEvent,
  cancelEvent,
  createEvent,
  deleteEvent,
  saveEvent,
  uncancelEvent,
} from "../lifecycle";
import { MUST_BE_OPTIONAL, QUESTIONS_LOCKED } from "../questions/dal";

const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

const sessionNotice = () => triggerOf("NEW_SERIES_SESSION", "s1:e1");
const cancelledNotice = () => triggerOf("EVENT_CANCELLED", "cancelled:e1");
// Its default offset; the rest are covered in notifications/__tests__/reminders.
const reminder = () => triggerOf("EVENT_REMINDER", "e1:2");
const liveReminders = () =>
  prisma.notificationTrigger.count({
    where: { type: "EVENT_REMINDER", withdrawnAt: null },
  });

// All a draft makes stale: its own pages.
const draftTags = (id: string) => [`event-${id}`, `event-questions-${id}`];

const START = new Date("2030-06-01T10:00:00.000Z");
const REMINDER_AT = new Date("2030-06-01T08:00:00.000Z"); // default 2h before

// A complete Event, as the wizard sends it. Moving the start moves the end
// with it, two hours later, unless the end is given.
function input(over: Partial<CreateEventInput> = {}): CreateEventInput {
  const start = over.datetimeISO ? new Date(over.datetimeISO) : START;
  return {
    title: "Sunday Worship",
    date: "2030-06-01",
    time: "10:00",
    datetimeISO: START.toISOString(),
    endDate: "2030-06-01",
    endTime: "12:00",
    endDatetimeISO: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
    location: "Main Hall",
    category: "YOUTH_MEETING",
    description: "Weekly service",
    churchId: "c1",
    questions: [],
    ...over,
  };
}

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

// Starts the change while a transaction that has done the work is still
// open, and commits it once the change is waiting on the same rows.
async function whileUncommitted<T>(
  work: (tx: Db) => Promise<unknown>,
  change: () => Promise<T>
): Promise<T> {
  let changing!: Promise<T>;
  await prisma.$transaction(async (tx) => {
    await work(tx);
    changing = change();
    // Long enough for the change to reach the row and wait for it.
    await new Promise((resolve) => setTimeout(resolve, 500));
  });
  return changing;
}

// c1 ── s1, s2        c2 ── s3
beforeEach(async () => {
  jest.clearAllMocks();
  await Promise.all(
    ["admin", "creator", "staff", "u1", "u2"].map((id) => makeUser(id))
  );
  await makeChurch("c1");
  await makeChurch("c2");
  await makeSeries("s1", "c1");
  await makeSeries("s2", "c1");
  await makeSeries("s3", "c2");
});

describe("createEvent", () => {
  it("refuses a guest and writes nothing", async () => {
    expect(await createEvent(input(), as(null))).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.event.count()).toBe(0);
  });

  it("gives the Church team the draft and makes them its Manager", async () => {
    const result = await createEvent(
      input({ isDraft: true }),
      as("creator", {
        church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
      })
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));

    const event = await prisma.event.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(event).toMatchObject({ isDraft: true, createdById: "creator" });
    expect(
      await prisma.grant.findMany({
        where: { eventId: result.id },
      })
    ).toEqual([
      expect.objectContaining({ userId: "creator", role: "EVENT_MANAGER" }),
    ]);
    // A draft is on no public page.
    expect(staleTags()).toEqual(draftTags(result.id));
  });

  it("published at once, sets up its reminders", async () => {
    const start = new Date(Date.now() + 3 * 24 * 3_600_000);
    const result = await createEvent(
      input({ isDraft: false, datetimeISO: start.toISOString() }),
      admin()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));

    const reminders = await prisma.notificationTrigger.findMany({
      where: { type: "EVENT_REMINDER", withdrawnAt: null },
      orderBy: { fireAt: "desc" },
      select: { key: true, fireAt: true },
    });
    expect(reminders).toEqual(
      [1, 2, 4, 24].map((hours) => ({
        key: `${result.id}:${hours}`,
        fireAt: new Date(start.getTime() - hours * 3_600_000),
      }))
    );
  });

  it("gives a Church Admin no redundant Creator Grant", async () => {
    const result = await createEvent(
      input({ isDraft: true }),
      as("staff", {
        church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
      })
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    expect(await prisma.grant.count()).toBe(0);
  });

  it("places a session in its Series' Church, whatever Church was sent", async () => {
    const result = await createEvent(
      input({ isDraft: true, seriesId: "s1", churchId: "c2" }),
      as("staff", {
        series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
      })
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: result.id } })
    ).toMatchObject({ churchId: "c1", seriesId: "s1" });
    // The Series Manager already runs every session, so no Grant of its own
    // that would outlive their Series role.
    expect(await prisma.grant.count()).toBe(0);
  });

  it("refuses Series staff outside their Series", async () => {
    expect(
      await createEvent(
        input({ isDraft: true, seriesId: "s2" }),
        as("staff", {
          series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
        })
      )
    ).toEqual({ error: "Unauthorised." });
  });

  it("asks for a Church when none can be found", async () => {
    expect(
      await createEvent(input({ isDraft: true, churchId: undefined }), admin())
    ).toEqual({ fieldErrors: { churchId: ["Church is required"] } });
  });

  it("refuses to publish an incomplete Event", async () => {
    const result = await createEvent(input({ title: "" }), admin());
    expect(result).toHaveProperty("fieldErrors.title");
    expect(await prisma.event.count()).toBe(0);
  });

  it("syncs questions and teaches them to the creator's library", async () => {
    const result = await createEvent(
      input({
        isDraft: true,
        requiresRegistration: true,
        questions: [
          {
            type: "SHORT_TEXT",
            label: "Dietary needs",
            options: [],
            required: false,
            order: 0,
          },
        ],
      }),
      admin()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));

    expect(
      await prisma.eventQuestion.count({ where: { eventId: result.id } })
    ).toBe(1);
    expect(
      await prisma.questionLibraryItem.count({
        where: { createdById: "admin" },
      })
    ).toBe(1);
  });

  it("creates for a trusted caller with no user, without a Grant", async () => {
    const system = {
      ability: as("x", { isPlatformAdmin: true }).ability,
      userId: null,
    };
    const result = await createEvent(input({ isDraft: true }), system);
    if (!("id" in result)) throw new Error(JSON.stringify(result));

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: result.id } })
    ).toMatchObject({ createdById: null });
    expect(await prisma.grant.count()).toBe(0);
  });
});

describe("saveEvent", () => {
  it("refuses the Church team with no Grant on the Event", async () => {
    await makeEvent({ id: "e1", churchId: "c1" });
    expect(
      await saveEvent(
        "e1",
        input({ title: "Changed" }),
        as("creator", {
          church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
        })
      )
    ).toEqual({ error: "Unauthorised." });
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ title: "Event e1" });
  });

  it("reports a missing Event as not found", async () => {
    expect(await saveEvent("nope", input(), admin())).toEqual({
      error: "Event not found.",
    });
  });

  it("lets an Event editor edit their Event in place", async () => {
    await makeEvent({ id: "e1", churchId: "c1" });
    expect(
      await saveEvent(
        "e1",
        input({ title: "Changed" }),
        as("u1", { event: [{ eventId: "e1", role: "EVENT_EDITOR" }] })
      )
    ).toEqual({});
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ title: "Changed" });
  });

  it("records the timezone a save names, and keeps it when one names none or an unknown one", async () => {
    await makeEvent({ id: "e1", churchId: "c1" });
    const timezone = async () =>
      (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })).timezone;

    await saveEvent("e1", input({ timezone: "Australia/Sydney" }), admin());
    expect(await timezone()).toBe("Australia/Sydney");

    await saveEvent("e1", input(), admin());
    await saveEvent("e1", input({ timezone: "Not/AZone" }), admin());
    expect(await timezone()).toBe("Australia/Sydney");
  });

  describe("Owning Church", () => {
    const bothChurches = () =>
      as("admin", {
        church: [
          { churchId: "c1", role: "CHURCH_ADMIN" },
          { churchId: "c2", role: "CHURCH_ADMIN" },
        ],
      });
    const home = async () =>
      prisma.event.findUniqueOrThrow({
        where: { id: "e1" },
        select: { churchId: true, seriesId: true },
      });

    it("keeps a published Event in its Church, whatever Church was sent", async () => {
      await makeEvent({ id: "e1", churchId: "c1" });
      expect(
        await saveEvent("e1", input({ churchId: "c2" }), bothChurches())
      ).toEqual({});
      expect(await home()).toEqual({ churchId: "c1", seriesId: null });
    });

    it("keeps a session in its Series, whatever Series was sent", async () => {
      await makeEvent({ id: "e1", churchId: "c1", seriesId: "s1" });
      expect(
        await saveEvent("e1", input({ seriesId: "s3" }), bothChurches())
      ).toEqual({});
      expect(await home()).toEqual({ churchId: "c1", seriesId: "s1" });
    });

    it("keeps a standalone Event standalone", async () => {
      await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
      expect(
        await saveEvent(
          "e1",
          input({ isDraft: true, seriesId: "s1" }),
          bothChurches()
        )
      ).toEqual({});
      expect(await home()).toEqual({ churchId: "c1", seriesId: null });
    });

    it("lets a draft change Church, giving the mover the Creator Grant there", async () => {
      // Edits e1 only through the c1 Grant, so without the Creator Grant the
      // move to c2 would lock them out.
      await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
      expect(
        await saveEvent(
          "e1",
          input({ isDraft: true, churchId: "c2" }),
          as("u1", {
            church: [
              { churchId: "c1", role: "CHURCH_ADMIN" },
              { churchId: "c2", role: "CHURCH_TEAM" },
            ],
          })
        )
      ).toEqual({});
      expect(await home()).toEqual({ churchId: "c2", seriesId: null });
      expect(await prisma.grant.findMany({ where: { eventId: "e1" } })).toEqual(
        [expect.objectContaining({ userId: "u1", role: "EVENT_MANAGER" })]
      );
      expect(staleTags()).toEqual(draftTags("e1"));
    });

    it("refuses to move a draft where the user may not create Events", async () => {
      await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
      expect(
        await saveEvent(
          "e1",
          input({ isDraft: true, churchId: "c2" }),
          as("u1", { event: [{ eventId: "e1", role: "EVENT_EDITOR" }] })
        )
      ).toEqual({ error: "Unauthorised." });
      expect(await home()).toEqual({ churchId: "c1", seriesId: null });
    });
  });

  it("syncs questions for a trusted caller without a library owner", async () => {
    await makeEvent({ id: "e1", churchId: "c1" });
    const system = {
      ability: as("x", { isPlatformAdmin: true }).ability,
      userId: null,
    };
    await saveEvent(
      "e1",
      input({
        requiresRegistration: true,
        questions: [
          {
            type: "SHORT_TEXT",
            label: "Allergies",
            options: [],
            required: true,
            order: 0,
          },
        ],
      }),
      system
    );
    expect(await prisma.eventQuestion.count({ where: { eventId: "e1" } })).toBe(
      1
    );
    expect(await prisma.questionLibraryItem.count()).toBe(0);
  });

  describe("questions once someone has answered", () => {
    const allergies = {
      type: "SHORT_TEXT" as const,
      label: "Allergies",
      options: [],
      required: true,
      order: 0,
    };

    const added = { ...allergies, label: "Phone", required: false };
    const save = (over: Partial<CreateEventInput>) =>
      saveEvent("e1", input({ requiresRegistration: true, ...over }), admin());
    const labels = async () =>
      (
        await prisma.eventQuestion.findMany({
          where: { eventId: "e1" },
          orderBy: { order: "asc" },
          select: { label: true },
        })
      ).map((q) => q.label);

    beforeEach(async () => {
      await makeEvent({
        id: "e1",
        churchId: "c1",
        requiresRegistration: true,
      });
      const q = await prisma.eventQuestion.create({
        data: {
          eventId: "e1",
          type: "SHORT_TEXT",
          label: "Allergies",
          required: true,
          order: 0,
        },
      });
      const a = await prisma.eventAttendee.create({
        data: { eventId: "e1", userId: "u1" },
      });
      await prisma.eventAttendeeResponse.create({
        data: { eventAttendeeId: a.id, questionId: q.id, answer: "None" },
      });
    });

    it("refuses a save that changes them, and writes nothing", async () => {
      const result = await save({
        title: "Renamed",
        questions: [{ ...allergies, label: "Diet" }],
      });
      expect(result).toEqual({ error: QUESTIONS_LOCKED });
      const event = await prisma.event.findUniqueOrThrow({
        where: { id: "e1" },
      });
      expect(event.title).not.toBe("Renamed");
      expect(await labels()).toEqual(["Allergies"]);
    });

    it("refuses one that removes them", async () => {
      expect(await save({ questions: [] })).toEqual({
        error: QUESTIONS_LOCKED,
      });
      expect(await labels()).toEqual(["Allergies"]);
    });

    it("adds optional ones around them, keeping the answers", async () => {
      expect(await save({ questions: [added, allergies] })).toEqual({});
      expect(await labels()).toEqual(["Phone", "Allergies"]);
      expect(await prisma.eventAttendeeResponse.count()).toBe(1);
    });

    it("lets one nobody answered change or go, but not become required", async () => {
      await save({ questions: [allergies, added] });

      expect(
        await save({ questions: [allergies, { ...added, required: true }] })
      ).toEqual({ error: MUST_BE_OPTIONAL });
      expect(
        await save({ questions: [allergies, { ...added, label: "Mobile" }] })
      ).toEqual({});
      expect(await labels()).toEqual(["Allergies", "Mobile"]);
      expect(await save({ questions: [allergies] })).toEqual({});
      expect(await labels()).toEqual(["Allergies"]);
      expect(await prisma.eventAttendeeResponse.count()).toBe(1);
    });

    it("doesn't count a question left blank as answered", async () => {
      await save({ questions: [allergies, added] });
      const [first, second] = await prisma.eventQuestion.findMany({
        where: { eventId: "e1" },
        orderBy: { order: "asc" },
      });
      expect(
        await attendEvent(
          "e1",
          {
            responses: [
              { questionId: first!.id, answer: "Nuts" },
              { questionId: second!.id, answer: "" },
            ],
          },
          as("u2")
        )
      ).toEqual({});

      expect(await save({ questions: [allergies] })).toEqual({});
      expect(await labels()).toEqual(["Allergies"]);
    });

    it("keeps the answered one of two identical questions", async () => {
      await prisma.eventQuestion.create({
        data: {
          eventId: "e1",
          type: "SHORT_TEXT",
          label: "Allergies",
          required: true,
          order: -1,
        },
      });

      expect(await save({ questions: [allergies] })).toEqual({});
      expect(await labels()).toEqual(["Allergies"]);
      expect(await prisma.eventAttendeeResponse.count()).toBe(1);
    });

    it("refuses a change when someone registers during the save", async () => {
      await prisma.eventAttendee.deleteMany({ where: { eventId: "e1" } });
      const [question] = await prisma.eventQuestion.findMany({
        where: { eventId: "e1" },
      });

      const saving = whileUncommitted(
        async (tx) => {
          // As registering does: holds the Event's row until it has finished.
          await tx.$queryRaw`SELECT 1 FROM events WHERE id = 'e1' FOR UPDATE`;
          const a = await tx.eventAttendee.create({
            data: { eventId: "e1", userId: "u1" },
          });
          await tx.eventAttendeeResponse.create({
            data: {
              eventAttendeeId: a.id,
              questionId: question!.id,
              answer: "None",
            },
          });
        },
        () => save({ questions: [{ ...allergies, label: "Diet" }] })
      );

      expect(await saving).toEqual({ error: QUESTIONS_LOCKED });
      expect(await labels()).toEqual(["Allergies"]);
    });

    it("refuses to add a required one", async () => {
      expect(
        await save({ questions: [allergies, { ...added, required: true }] })
      ).toEqual({ error: MUST_BE_OPTIONAL });
      expect(await labels()).toEqual(["Allergies"]);
    });

    it("drops them, and their answers, when registration is turned off", async () => {
      expect(
        await save({ requiresRegistration: false, questions: [allergies] })
      ).toEqual({});
      expect(await labels()).toEqual([]);
      expect(await prisma.eventAttendee.count()).toBe(0);
      expect(
        await prisma.savedEvent.findMany({ select: { userId: true } })
      ).toEqual([{ userId: "u1" }]);
    });

    it("accepts a save that resends them unchanged", async () => {
      const result = await save({ title: "Renamed", questions: [allergies] });
      expect(result).not.toHaveProperty("error");
      const event = await prisma.event.findUniqueOrThrow({
        where: { id: "e1" },
      });
      expect(event.title).toBe("Renamed");
      expect(await prisma.eventAttendeeResponse.count()).toBe(1);
    });
  });

  describe("draft state", () => {
    beforeEach(async () => {
      await makeEvent({
        id: "e1",
        churchId: "c1",
        seriesId: "s1",
        isDraft: true,
        datetime: START,
      });
      await attend("e1", "u1");
      await follow("s1", "u2");
    });

    it("publishing schedules its reminders and records the new session", async () => {
      expect(
        await saveEvent(
          "e1",
          input({ seriesId: "s1", isDraft: false }),
          admin()
        )
      ).toEqual({});

      expect(await liveReminders()).toBe(4);
      expect(await reminder()).toMatchObject({ fireAt: REMINDER_AT });
      expect(await sessionNotice()).toMatchObject({
        data: { seriesId: "s1", eventId: "e1" },
        actorId: "admin",
        firedAt: null,
        withdrawnAt: null,
      });
      // It joined the public Church lists.
      expect(staleTags()).toContain("churches");
    });

    it("re-saving a published Event queues nothing new", async () => {
      await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin());
      await prisma.notificationTrigger.updateMany({
        data: { firedAt: new Date() },
      });
      jest.mocked(trigger).mockClear();

      await saveEvent(
        "e1",
        input({ seriesId: "s1", title: "Renamed" }),
        admin()
      );

      // Not revived as a new generation.
      expect(await sessionNotice()).toMatchObject({
        generation: 0,
        firedAt: expect.any(Date),
      });
      // Nor are its reminders, as the start is unchanged.
      expect(trigger).not.toHaveBeenCalled();
    });

    it("a published Event never goes back to draft", async () => {
      await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin());
      expect(
        await saveEvent("e1", input({ seriesId: "s1", isDraft: true }), admin())
      ).toEqual({ error: "A published event cannot go back to draft." });

      expect(
        await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
      ).toMatchObject({ isDraft: false });
      expect(await liveReminders()).toBe(4);
      expect(await sessionNotice()).toMatchObject({ withdrawnAt: null });
    });

    it("an omitted isDraft keeps the current state and queues only its nudge", async () => {
      await saveEvent("e1", input({ seriesId: "s1" }), admin());

      expect(
        await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
      ).toMatchObject({ isDraft: true });
      expect(
        await prisma.notificationTrigger.findMany({ select: { type: true } })
      ).toEqual([{ type: "NUDGE_DRAFT_UNPUBLISHED" }]);
    });

    it("a draft may be saved incomplete", async () => {
      expect(
        await saveEvent(
          "e1",
          input({ seriesId: "s1", title: "", location: "" }),
          admin()
        )
      ).toEqual({});
    });

    it("a published Event must stay complete, however it is saved", async () => {
      await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin());

      const result = await saveEvent(
        "e1",
        input({ seriesId: "s1", title: "" }),
        admin()
      );

      expect(result).toHaveProperty("fieldErrors.title");
      expect(
        await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
      ).toMatchObject({ title: "Sunday Worship" });
    });

    it("changing draft state needs publish, not just update", async () => {
      const updateOnly = createPrismaAbility<AppAbility>([
        { action: "update", subject: "Event" },
      ]);

      expect(
        await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), {
          ability: updateOnly,
          userId: "u1",
        })
      ).toEqual({ error: "Unauthorised." });
    });

    it("an Event Editor saves a draft but can't publish it", async () => {
      const editor = as("u1", {
        event: [{ eventId: "e1", role: "EVENT_EDITOR" }],
      });
      expect(
        await saveEvent("e1", input({ seriesId: "s1", isDraft: true }), editor)
      ).toEqual({});
      expect(
        await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), editor)
      ).toEqual({ error: "Unauthorised." });
    });

    it("rescheduling a published Event moves its reminders", async () => {
      await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin());
      const later = new Date("2030-06-02T18:00:00.000Z");

      await saveEvent(
        "e1",
        input({ seriesId: "s1", datetimeISO: later.toISOString() }),
        admin()
      );

      expect(await reminder()).toMatchObject({
        fireAt: new Date("2030-06-02T16:00:00.000Z"),
      });
    });

    it("a failure part-way through rolls the whole change back", async () => {
      jest.mocked(trigger).mockRejectedValueOnce(new Error("triggers down"));

      await expect(
        saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin())
      ).rejects.toThrow("triggers down");

      expect(
        await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
      ).toMatchObject({ isDraft: true });
      expect(await prisma.notificationTrigger.count()).toBe(0);
      expect(updateTag).not.toHaveBeenCalled();
    });
  });
});

describe("publishing needs a start time still to come", () => {
  const PAST = new Date("2020-06-01T10:00:00.000Z");
  const past = { date: "2020-06-01", datetimeISO: PAST.toISOString() };

  it("refuses to create a published Event in the past", async () => {
    expect(await createEvent(input(past), admin())).toEqual({
      fieldErrors: { date: ["Date must be in the future"] },
    });
    expect(await prisma.event.count()).toBe(0);
  });

  it("refuses to publish a draft dated in the past", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    expect(
      await saveEvent("e1", input({ ...past, isDraft: false }), admin())
    ).toHaveProperty("fieldErrors.date");
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ isDraft: true });
  });

  it("refuses to move a published Event into the past", async () => {
    await makeEvent({ id: "e1", churchId: "c1", datetime: START });
    expect(await saveEvent("e1", input(past), admin())).toHaveProperty(
      "fieldErrors.date"
    );
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ datetime: START });
  });

  it("lets a draft keep a past date", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    expect(await saveEvent("e1", input(past), admin())).toEqual({});
  });
});

describe("an Event's end", () => {
  const stored = () => prisma.event.findUniqueOrThrow({ where: { id: "e1" } });

  it("is stored with its start", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    await saveEvent("e1", input({ isDraft: false }), admin());
    expect(await stored()).toMatchObject({
      datetime: START,
      endDatetime: new Date("2030-06-01T12:00:00.000Z"),
    });
  });

  it("is needed to publish", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    expect(
      await saveEvent(
        "e1",
        input({ isDraft: false, endDate: "", endTime: "", endDatetimeISO: "" }),
        admin()
      )
    ).toHaveProperty("fieldErrors.endDate");
  });

  it("must come after the start to publish", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    expect(
      await saveEvent(
        "e1",
        input({ isDraft: false, endDatetimeISO: START.toISOString() }),
        admin()
      )
    ).toEqual({ fieldErrors: { endDate: ["End must be after the start"] } });
    expect(await stored()).toMatchObject({ isDraft: true });
  });

  it("gives a camp its days, with no separate end date", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    await saveEvent(
      "e1",
      input({ category: "CAMP", allowPartialDays: true }),
      admin()
    );
    expect(await stored()).toMatchObject({
      allowPartialDays: true,
      categoryDetails: { v: 1, agenda: [] },
    });
    expect((await stored()).categoryDetails).not.toHaveProperty("endDate");
  });
});

describe("registration rules", () => {
  const stored = () => prisma.event.findUniqueOrThrow({ where: { id: "e1" } });
  beforeEach(() => makeEvent({ id: "e1", churchId: "c1", isDraft: true }));

  it("makes a Category that requires registration take it, whatever was sent", async () => {
    await saveEvent(
      "e1",
      input({ category: "CAMP", requiresRegistration: false, capacity: 30 }),
      admin()
    );
    expect(await stored()).toMatchObject({
      requiresRegistration: true,
      capacity: 30,
    });
  });

  it("allows partial days only where the Category does", async () => {
    await saveEvent(
      "e1",
      input({ requiresRegistration: true, allowPartialDays: true }),
      admin()
    );
    expect(await stored()).toMatchObject({ allowPartialDays: false });
  });

  it("keeps no limit or details to collect without registration", async () => {
    await saveEvent(
      "e1",
      input({
        requiresRegistration: false,
        capacity: 30,
      }),
      admin()
    );
    expect(await stored()).toMatchObject({
      capacity: null,
      allowPartialDays: false,
    });
  });

  it("stores the rules as sent when registration is on", async () => {
    await saveEvent(
      "e1",
      input({
        requiresRegistration: true,
        capacity: 30,
      }),
      admin()
    );
    expect(await stored()).toMatchObject({
      requiresRegistration: true,
      capacity: 30,
    });
  });
});

describe("Category", () => {
  const category = async () =>
    (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })).category;

  it("is fixed once published, whatever Category was sent", async () => {
    await makeEvent({ id: "e1", churchId: "c1", datetime: START });
    expect(await saveEvent("e1", input({ category: "CAMP" }), admin())).toEqual(
      {}
    );
    expect(await category()).toBe("BIBLE_STUDY");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } }))
        .categoryDetails
    ).toEqual({});
  });

  it("may still change on a draft", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    await saveEvent("e1", input({ category: "YOUTH_MEETING" }), admin());
    expect(await category()).toBe("YOUTH_MEETING");
  });
});

describe("a closed Category (out of Season or retired)", () => {
  afterEach(restoreCategories);
  const refused = (label = "Camp") => ({
    fieldErrors: { category: [`${label} is no longer offered`] },
  });
  const category = async () =>
    (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })).category;

  it("can't be given to a new Event, draft or not", async () => {
    alterCategory("CAMP", { retired: true });
    expect(await createEvent(input({ category: "CAMP" }), admin())).toEqual(
      refused()
    );
    expect(
      await createEvent(input({ category: "CAMP", isDraft: true }), admin())
    ).toEqual(refused());
    expect(await prisma.event.count()).toBe(0);
  });

  it("names its Season when out of it", async () => {
    alterCategory("CAMP", { season: seasonNotToday() });
    const result = await createEvent(input({ category: "CAMP" }), admin());
    expect(result).toEqual({
      fieldErrors: {
        category: [expect.stringMatching(/^Camp can only be chosen /)],
      },
    });
  });

  it("can't be changed to on a draft", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    alterCategory("CAMP", { retired: true });
    expect(
      await saveEvent("e1", input({ category: "CAMP", isDraft: true }), admin())
    ).toEqual(refused());
    expect(await category()).toBe("BIBLE_STUDY");
  });

  it("stays on a draft saved again, but stops it being published", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    alterCategory("BIBLE_STUDY", { retired: true });
    const draft = input({ category: "BIBLE_STUDY", isDraft: true });
    expect(await saveEvent("e1", draft, admin())).toEqual({});
    expect(
      await saveEvent("e1", { ...draft, isDraft: false }, admin())
    ).toEqual(refused("Bible Study"));
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })).isDraft
    ).toBe(true);
  });

  it("stays on a published Event, which can still be edited", async () => {
    await makeEvent({ id: "e1", churchId: "c1", datetime: START });
    alterCategory("BIBLE_STUDY", { retired: true });
    expect(await saveEvent("e1", input({ title: "Renamed" }), admin())).toEqual(
      {}
    );
    expect(await category()).toBe("BIBLE_STUDY");
  });
});

describe("Category details", () => {
  const stored = async () =>
    (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } }))
      .categoryDetails;
  const item = { id: "a1", date: "2030-06-01", title: "  Worship  " };
  beforeEach(() => makeEvent({ id: "e1", churchId: "c1", isDraft: true }));

  it("stores a camp's details with their version, as publishing checks them", async () => {
    expect(
      await saveEvent(
        "e1",
        input({
          category: "CAMP",
          isDraft: false,
          details: { agenda: [item] },
        }),
        admin()
      )
    ).toEqual({});
    expect(await stored()).toEqual({
      v: 1,
      agenda: [{ id: "a1", date: "2030-06-01", title: "Worship" }],
    });
  });

  it("refuses to publish details that fail their Category's rules", async () => {
    const result = await saveEvent(
      "e1",
      input({
        category: "CAMP",
        isDraft: false,
        details: { agenda: [{ ...item, title: " " }] },
      }),
      admin()
    );
    expect(result).toEqual({
      fieldErrors: expect.objectContaining({ details: expect.anything() }),
    });
    expect(await stored()).toEqual({});
  });

  it("lets a draft keep half-filled details", async () => {
    await saveEvent(
      "e1",
      {
        ...input({ category: "CAMP" }),
        isDraft: true,
        details: { agenda: [{ id: "a1" }] },
      },
      admin()
    );
    expect(await stored()).toEqual({
      v: 1,
      agenda: [{ id: "a1", date: "", title: "" }],
    });
  });

  it("keeps only the fields the Category defines", async () => {
    await saveEvent(
      "e1",
      input({ category: "CAMP", details: { agenda: [], stray: true } }),
      admin()
    );
    expect(await stored()).toEqual({ v: 1, agenda: [] });
  });

  it("drops a draft's details when it changes to a Category without any", async () => {
    await saveEvent(
      "e1",
      {
        ...input({ category: "CAMP", details: { agenda: [item] } }),
        isDraft: true,
      },
      admin()
    );
    await saveEvent(
      "e1",
      {
        ...input({ category: "BIBLE_STUDY", details: { agenda: [item] } }),
        isDraft: true,
      },
      admin()
    );
    expect(await stored()).toEqual({});
  });

  it("keeps details it can't read when a save sends none", async () => {
    const unreadable = { v: 99, agenda: "?" };
    await prisma.event.update({
      where: { id: "e1" },
      data: { category: "CAMP", categoryDetails: unreadable },
    });
    const draft = { ...input({ category: "CAMP" }), isDraft: true };
    delete draft.details;
    expect(await saveEvent("e1", draft, admin())).toEqual({});
    expect(await stored()).toEqual(unreadable);
    // A new Category starts its own details.
    await saveEvent("e1", { ...draft, category: "BIBLE_STUDY" }, admin());
    expect(await stored()).toEqual({});
  });

  it("checks kept details as stored before publishing", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const publish = { ...input({ category: "CAMP" }), isDraft: false };
    delete publish.details;
    const isDraft = async () =>
      (await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })).isDraft;

    for (const unpublishable of [
      { v: 99, agenda: [] }, // can't be read
      { v: 1, agenda: [{ id: "a1", date: "", title: "" }] }, // half-filled
    ]) {
      await prisma.event.update({
        where: { id: "e1" },
        data: { category: "CAMP", categoryDetails: unpublishable },
      });
      expect(await saveEvent("e1", publish, admin())).toEqual({
        fieldErrors: {
          details: [
            "This event's details are incomplete or couldn't be loaded, so it can't be published.",
          ],
        },
      });
      expect(await isDraft()).toBe(true);
    }

    const complete = { v: 1, agenda: [item] };
    await prisma.event.update({
      where: { id: "e1" },
      data: { categoryDetails: complete },
    });
    expect(await saveEvent("e1", publish, admin())).toEqual({});
    expect(await isDraft()).toBe(false);
    expect(await stored()).toEqual(complete);
    spy.mockRestore();
  });
});

describe("Christmas Carols", () => {
  afterEach(restoreCategories);

  it("can be published with its route in Season", async () => {
    // Whatever today is, as if in Season.
    alterCategory("CHRISTMAS_CAROLS", { season: undefined });
    const result = await createEvent(
      input({
        category: "CHRISTMAS_CAROLS",
        isDraft: false,
        details: {
          route: [{ id: "s1", place: "Elm Park", time: "19:00" }],
          bring: "A torch",
        },
      }),
      admin()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: result.id } })
    ).toEqual(
      expect.objectContaining({
        requiresRegistration: false,
        categoryDetails: {
          v: 1,
          route: [{ id: "s1", place: "Elm Park", time: "19:00" }],
          bring: "A torch",
        },
      })
    );
  });

  it("can't be chosen out of Season", async () => {
    alterCategory("CHRISTMAS_CAROLS", { season: seasonNotToday() });
    expect(
      await createEvent(input({ category: "CHRISTMAS_CAROLS" }), admin())
    ).toHaveProperty("fieldErrors.category");
  });
});

describe("public pages", () => {
  const PUBLIC = ["events-list", "church-c1", "series", "series-s1"];
  const makeSession = (isDraft: boolean) =>
    makeEvent({
      id: "e1",
      churchId: "c1",
      seriesId: "s1",
      datetime: START,
      isDraft,
    });

  it("stay cached while a draft is saved, cancelled and un-cancelled", async () => {
    await makeSession(true);
    const changes = [
      () => saveEvent("e1", input({ isDraft: true }), admin()),
      // Left out, isDraft stays as it was.
      () => saveEvent("e1", input(), admin()),
      () => cancelEvent("e1", "Rain", admin()),
      () => uncancelEvent("e1", admin()),
    ];
    for (const change of changes) {
      jest.clearAllMocks();
      expect(await change()).toEqual({});
      expect(staleTags()).toEqual(draftTags("e1"));
    }
  });

  it("refresh when an Event is created published", async () => {
    expect(
      await createEvent(input({ seriesId: "s1" }), admin())
    ).toHaveProperty("id");
    expect(staleTags()).toEqual(
      expect.arrayContaining([...PUBLIC, "churches"])
    );
  });

  it("refresh when a draft is published, and on every change after", async () => {
    await makeSession(true);
    const changes = [
      () => saveEvent("e1", input({ isDraft: false }), admin()),
      () => saveEvent("e1", input({ title: "Renamed" }), admin()),
      () => cancelEvent("e1", "Rain", admin()),
      () => uncancelEvent("e1", admin()),
    ];
    for (const change of changes) {
      jest.clearAllMocks();
      expect(await change()).toEqual({});
      expect(staleTags()).toEqual(expect.arrayContaining(PUBLIC));
    }
  });
});

describe("a draft published while another change is under way", () => {
  // Starts the change once the publish has written, but before it commits.
  async function duringPublish<T>(change: () => Promise<T>): Promise<T> {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      isDraft: true,
      datetime: START,
    });
    return whileUncommitted(
      (tx) =>
        tx.event.update({ where: { id: "e1" }, data: { isDraft: false } }),
      change
    );
  }

  it("is not deleted", async () => {
    expect(await duringPublish(() => deleteEvent("e1", admin()))).toEqual({
      error: "A published event cannot be deleted.",
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it("refreshes public pages when cancelled", async () => {
    expect(
      await duringPublish(() => cancelEvent("e1", "Rain", admin()))
    ).toEqual({});
    expect(staleTags()).toContain("events-list");
  });
});

describe("an Event that has happened", () => {
  const PAST = new Date("2020-06-01T10:00:00.000Z");

  beforeEach(async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      title: "Picnic",
      description: "Before",
      datetime: PAST,
    });
  });

  const event = () => prisma.event.findUniqueOrThrow({ where: { id: "e1" } });

  it("cannot be edited", async () => {
    expect(
      await saveEvent(
        "e1",
        input({ title: "Renamed", description: "After" }),
        admin()
      )
    ).toEqual({ error: "This event has already happened." });
    expect(await event()).toMatchObject({
      title: "Picnic",
      description: "Before",
    });
  });

  it("refuses a user with no Grant as unauthorised", async () => {
    expect(await saveEvent("e1", input(), as("u2"))).toEqual({
      error: "Unauthorised.",
    });
  });

  it("cannot be cancelled or un-cancelled", async () => {
    expect(await cancelEvent("e1", "Rain", admin())).toEqual({
      error: "This event has already happened.",
    });
    await prisma.event.update({
      where: { id: "e1" },
      data: { cancelledAt: PAST, cancellationReason: "Rain" },
    });
    expect(await uncancelEvent("e1", admin())).toEqual({
      error: "This event has already happened.",
    });
    expect(await event()).toMatchObject({ cancellationReason: "Rain" });
  });
});

describe("cancelEvent and uncancelEvent", () => {
  beforeEach(async () => {
    await makeEvent({ id: "e1", churchId: "c1", datetime: START });
    await attend("e1", "u1");
    await saveEvent("e1", input({ title: "Picnic", isDraft: false }), admin());
    jest.clearAllMocks();
  });

  it("cancel withdraws reminders and records the cancellation", async () => {
    expect(await cancelEvent("e1", "Rain", admin())).toEqual({});

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ cancellationReason: "Rain" });
    expect(await liveReminders()).toBe(0);
    expect(await cancelledNotice()).toMatchObject({
      data: { eventId: "e1" },
      actorId: "admin",
      generation: 0,
      firedAt: null,
      withdrawnAt: null,
    });
    expect(staleTags()).toEqual(
      expect.arrayContaining(["event-e1", "church-c1"])
    );
  });

  it("refuses a user with no Grant on the Event", async () => {
    expect(await cancelEvent("e1", "Rain", as("u2"))).toEqual({
      error: "Unauthorised.",
    });
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ cancelledAt: null });
  });

  it("is the Event Manager's, not the Editor's or Helper's", async () => {
    for (const role of ["EVENT_EDITOR", "EVENT_HELPER"] as const)
      expect(
        await cancelEvent(
          "e1",
          "Rain",
          as("u2", { event: [{ eventId: "e1", role }] })
        )
      ).toEqual({ error: "Unauthorised." });
    const manager = as("u2", {
      event: [{ eventId: "e1", role: "EVENT_MANAGER" }],
    });
    expect(await cancelEvent("e1", "Rain", manager)).toEqual({});
    expect(await uncancelEvent("e1", manager)).toEqual({});
  });

  it("uncancel clears the cancellation", async () => {
    await cancelEvent("e1", "Rain", admin());

    expect(await uncancelEvent("e1", admin())).toEqual({});
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ cancelledAt: null, cancellationReason: null });
  });

  it("uncancel reports a missing Event", async () => {
    expect(await uncancelEvent("nope", admin())).toEqual({
      error: "Event not found.",
    });
  });
});

// An Event has live reminders exactly when it is published, not cancelled and
// still ahead (each offset is covered in notifications/__tests__/reminders).
describe("notices follow the Event", () => {
  beforeEach(async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      seriesId: "s1",
      isDraft: true,
      datetime: START,
    });
    await attend("e1", "u1");
    await follow("s1", "u2");
    await saveEvent(
      "e1",
      input({ seriesId: "s1", title: "Picnic", isDraft: false }),
      admin()
    );
    jest.clearAllMocks();
  });

  it("uncancel restores the reminders cancel withdrew", async () => {
    await cancelEvent("e1", "Rain", admin());
    await uncancelEvent("e1", admin());

    expect(await liveReminders()).toBe(4);
    expect(await reminder()).toMatchObject({ fireAt: REMINDER_AT });
  });

  it("uncancel withdraws the cancellation notice", async () => {
    await cancelEvent("e1", "Rain", admin());
    await uncancelEvent("e1", admin());

    expect(await cancelledNotice()).toMatchObject({
      withdrawnAt: expect.any(Date),
    });
  });

  it("cancelling again after the notice fired is news again", async () => {
    await cancelEvent("e1", "Rain", admin());
    await prisma.notificationTrigger.updateMany({
      where: { type: "EVENT_CANCELLED" },
      data: { firedAt: new Date() },
    });
    await uncancelEvent("e1", admin());
    await cancelEvent("e1", "Rain again", admin());

    expect(await cancelledNotice()).toMatchObject({
      generation: 1,
      firedAt: null,
      withdrawnAt: null,
    });
  });

  it("cancelling an Event already cancelled only changes the reason", async () => {
    await cancelEvent("e1", "Rain", admin());
    const notice = await prisma.notificationTrigger.findUniqueOrThrow({
      where: { type_key: { type: "EVENT_CANCELLED", key: "cancelled:e1" } },
    });
    expect(
      await fanOut(
        {
          triggerId: notice.id,
          generation: 0,
          fireAt: notice.fireAt.toISOString(),
        },
        { sendTrigger: jest.fn(), sendPush: jest.fn() }
      )
    ).toEqual({ notified: 2 });

    expect(await cancelEvent("e1", "Snow", admin())).toEqual({});

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ cancellationReason: "Snow" });
    expect(await cancelledNotice()).toMatchObject({
      generation: 0,
      firedAt: expect.any(Date),
      withdrawnAt: null,
    });
    expect(await prisma.notification.count()).toBe(2);
  });

  it("cancel withdraws the new-session notice, and uncancel does not resend it", async () => {
    await cancelEvent("e1", "Rain", admin());
    const withdrawn = await sessionNotice();
    expect(withdrawn).toMatchObject({ withdrawnAt: expect.any(Date) });

    await uncancelEvent("e1", admin());
    expect(await sessionNotice()).toEqual(withdrawn);
  });

  it("a cancelled Event gets no reminders, even when rescheduled", async () => {
    await cancelEvent("e1", "Rain", admin());
    await saveEvent(
      "e1",
      input({ seriesId: "s1", datetimeISO: "2030-07-01T10:00:00.000Z" }),
      admin()
    );

    expect(await liveReminders()).toBe(0);
  });

  it("an Event whose reminder time has passed gets none", async () => {
    const soon = new Date(Date.now() + 30 * 60_000);
    await saveEvent(
      "e1",
      input({ seriesId: "s1", datetimeISO: soon.toISOString() }),
      admin()
    );

    expect(await liveReminders()).toBe(0);
  });
});

describe("deleteEvent", () => {
  beforeEach(async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      seriesId: "s1",
      isDraft: true,
      datetime: START,
    });
    jest.clearAllMocks();
  });

  it("deletes a draft", async () => {
    expect(await deleteEvent("e1", admin())).toEqual({});

    expect(await prisma.event.count()).toBe(0);
    expect(staleTags()).toEqual(draftTags("e1"));
  });

  it("never deletes a published Event", async () => {
    await saveEvent("e1", input({ seriesId: "s1", isDraft: false }), admin());

    expect(await deleteEvent("e1", admin())).toEqual({
      error: "A published event cannot be deleted.",
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it("refuses a user with no Grant and deletes nothing", async () => {
    expect(await deleteEvent("e1", as("u2"))).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.event.count()).toBe(1);
  });
});

describe("turning registration off", () => {
  beforeEach(async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      datetime: START,
      requiresRegistration: true,
    });
    await saveEvent(
      "e1",
      input({ isDraft: false, requiresRegistration: true }),
      admin()
    );
    await attend("e1", "u1");
    await saveEvent(
      "e1",
      input({ requiresRegistration: true, title: "Picnic" }),
      admin()
    );
  });

  it("turns each registration into a save, keeping them in its Audience", async () => {
    expect(
      await saveEvent("e1", input({ requiresRegistration: false }), admin())
    ).toEqual({});

    expect(await prisma.eventAttendee.count({ where: { eventId: "e1" } })).toBe(
      0
    );
    expect(
      await prisma.savedEvent.findMany({
        where: { eventId: "e1" },
        select: { userId: true },
      })
    ).toEqual([{ userId: "u1" }]);
    expect(await audienceIds(prisma, "e1")).toEqual(["u1"]);
  });
});

describe("Organiser", () => {
  const youthCreator = () =>
    as("creator", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
    });
  const youthAdmin = () =>
    as("creator", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
    });

  beforeEach(async () => {
    await makeOrganiser("o1", "c1");
    await makeOrganiser("o2", "c1");
    await makeOrganiser("o3", "c2");
    await makeSeries("s4", "c1", "o1");
  });

  const organiserOf = async (id: string) =>
    (
      await prisma.event.findUniqueOrThrow({
        where: { id },
        select: { organiserId: true },
      })
    ).organiserId;

  it("lets an Organiser's team create under it, and makes them its Manager", async () => {
    const result = await createEvent(
      input({ organiserId: "o1", isDraft: true }),
      youthCreator()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    expect(await organiserOf(result.id)).toBe("o1");
    expect(
      await prisma.grant.findMany({
        where: { eventId: result.id },
      })
    ).toEqual([
      expect.objectContaining({ userId: "creator", role: "EVENT_MANAGER" }),
    ]);
  });

  it("doesn't let an Organiser's team host as the Church", async () => {
    expect(
      await createEvent(input({ organiserId: null }), youthCreator())
    ).toEqual({ error: "Unauthorised." });
    expect(
      await createEvent(input({ organiserId: "o2" }), youthCreator())
    ).toEqual({ error: "Unauthorised." });
    expect(await prisma.event.count()).toBe(0);
  });

  it("refuses an Organiser of another Church", async () => {
    expect(await createEvent(input({ organiserId: "o3" }), admin())).toEqual({
      fieldErrors: { organiserId: [expect.any(String)] },
    });
  });

  it("gives a session its Series' Organiser, whatever was sent", async () => {
    const result = await createEvent(
      input({ seriesId: "s4", organiserId: "o2" }),
      youthAdmin()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    expect(await organiserOf(result.id)).toBe("o1");
  });

  it("lets a draft change Organiser, if the mover may create there", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    const both = as("creator", {
      organiser: [
        { organiserId: "o1", role: "ORGANISER_ADMIN" },
        { organiserId: "o2", role: "ORGANISER_TEAM" },
      ],
    });

    expect(
      await saveEvent("e1", input({ organiserId: "o2", isDraft: true }), both)
    ).toEqual({});
    expect(await organiserOf("e1")).toBe("o2");
    // As if created there: the mover keeps editing it.
    expect(await prisma.grant.findMany({ where: { eventId: "e1" } })).toEqual([
      expect.objectContaining({ userId: "creator", role: "EVENT_MANAGER" }),
    ]);
  });

  it("refuses a move by an Editor, who would become its Manager", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    // May create as the Church, and edit e1, but not run it.
    const editor = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
      event: [{ eventId: "e1", role: "EVENT_EDITOR" }],
    });
    expect(
      await saveEvent("e1", input({ organiserId: null, isDraft: true }), editor)
    ).toEqual({ error: "Unauthorised." });
    expect(await organiserOf("e1")).toBe("o1");
    expect(await prisma.grant.count({ where: { eventId: "e1" } })).toBe(0);
    // ...while saving it where it is still works.
    expect(
      await saveEvent("e1", input({ organiserId: "o1", isDraft: true }), editor)
    ).toEqual({});
  });

  it("refuses a draft moved where the mover may not create", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    const manager = as("creator", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
    });
    expect(
      await saveEvent(
        "e1",
        input({ organiserId: null, isDraft: true }),
        manager
      )
    ).toEqual({ error: "Unauthorised." });
    expect(await organiserOf("e1")).toBe("o1");
  });

  it("keeps a draft's Organiser when a save doesn't send one", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    expect(await saveEvent("e1", input({ isDraft: true }), admin())).toEqual(
      {}
    );
    expect(await organiserOf("e1")).toBe("o1");
  });

  it("drops the Organiser of a draft moved to another Church", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    const bothChurches = as("admin", {
      church: [
        { churchId: "c1", role: "CHURCH_ADMIN" },
        { churchId: "c2", role: "CHURCH_ADMIN" },
      ],
    });
    expect(
      await saveEvent(
        "e1",
        input({ churchId: "c2", isDraft: true }),
        bothChurches
      )
    ).toEqual({});
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toEqual(expect.objectContaining({ churchId: "c2", organiserId: null }));
  });

  it("drops, rather than refuses, the old Organiser sent with a moved draft", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: true,
    });
    const bothChurches = as("admin", {
      church: [
        { churchId: "c1", role: "CHURCH_ADMIN" },
        { churchId: "c2", role: "CHURCH_ADMIN" },
      ],
    });
    expect(
      await saveEvent(
        "e1",
        input({ churchId: "c2", organiserId: "o1", isDraft: true }),
        bothChurches
      )
    ).toEqual({});
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toEqual(expect.objectContaining({ churchId: "c2", organiserId: null }));
  });

  it("refuses an Organiser of another Church on a draft that stays put", async () => {
    await makeEvent({ id: "e1", churchId: "c1", isDraft: true });
    expect(
      await saveEvent(
        "e1",
        input({ churchId: "c1", organiserId: "o3", isDraft: true }),
        admin()
      )
    ).toEqual({
      fieldErrors: {
        organiserId: ["That Organiser isn't part of this Church."],
      },
    });
  });

  it("keeps a published Event's Organiser, whatever was sent", async () => {
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      isDraft: false,
      datetime: START,
      endDatetime: new Date(START.getTime() + 2 * 3_600_000),
    });
    expect(
      await saveEvent("e1", input({ organiserId: "o2" }), admin())
    ).toEqual({});
    expect(await organiserOf("e1")).toBe("o1");
  });
});
