jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
let mockUserId: string | null = "u1";
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(async () => mockUserId),
}));

import { prisma } from "@/lib/db";
import { makeChurch, makeEvent, makeUser } from "@/test/db/factories";
import { registerEventAction } from "../../actions/attendance";
import type { RegistrationFormValues } from "../../validations/event";
import { getMyRegistration } from "../data";
import { registrationFormValues, type Collects } from "../rules";

const collects: Collects = {
  days: ["2030-06-01", "2030-06-02", "2030-06-03"],
  questions: [
    {
      id: "q1",
      type: "SHORT_TEXT",
      label: "Church?",
      options: [],
      required: true,
    },
    {
      id: "q2",
      type: "YES_NO",
      label: "Driving?",
      options: [],
      required: false,
    },
    {
      id: "q3",
      type: "PHONE",
      label: "Phone number",
      options: [],
      required: false,
    },
  ],
};

const filled: RegistrationFormValues = {
  selectedDays: ["2030-06-01", "2030-06-03"],
  responses: {
    q1: { answer: "St Mark's", fileUrl: null },
    q2: { answer: "false", fileUrl: null },
    q3: { answer: "0491 570 006", fileUrl: null },
  },
};

beforeEach(async () => {
  mockUserId = "u1";
  await Promise.all([makeUser("u1"), makeUser("u2"), makeChurch("c1")]);
  await makeEvent({
    id: "e1",
    churchId: "c1",
    datetime: new Date("2030-06-01T10:00:00.000Z"),
    endDatetime: new Date("2030-06-03T15:00:00.000Z"),
    requiresRegistration: true,
    allowPartialDays: true,
  });
  await prisma.eventQuestion.createMany({
    data: collects.questions.map((q, order) => ({
      ...q,
      eventId: "e1",
      order,
    })),
  });
});

describe("a Registration's round trip", () => {
  it("loses nothing when saved again unchanged", async () => {
    expect(await registerEventAction("e1", filled)).toEqual({ success: true });
    const before = await getMyRegistration("e1", "u1");

    const form = registrationFormValues(collects, before);
    expect(form).toEqual(filled);
    expect(await registerEventAction("e1", form)).toEqual({ success: true });

    expect(await getMyRegistration("e1", "u1")).toEqual(before);
  });

  it("clears what the Attendee clears", async () => {
    await registerEventAction("e1", filled);
    const form = registrationFormValues(
      collects,
      await getMyRegistration("e1", "u1")
    );

    await registerEventAction("e1", {
      ...form,
      responses: { ...form.responses, q3: { answer: "", fileUrl: null } },
    });

    expect((await getMyRegistration("e1", "u1"))?.responses).toEqual({
      q1: { answer: "St Mark's", fileUrl: null },
      q2: { answer: "false", fileUrl: null },
    });
  });

  it("keeps no answer that wasn't sent again", async () => {
    await registerEventAction("e1", filled);

    await registerEventAction("e1", {
      ...filled,
      responses: { q1: { answer: "St Luke's", fileUrl: null } },
    });

    expect((await getMyRegistration("e1", "u1"))?.responses).toEqual({
      q1: { answer: "St Luke's", fileUrl: null },
    });
  });

  it("is null for a user who isn't an Attendee", async () => {
    await registerEventAction("e1", filled);
    expect(await getMyRegistration("e1", "u2")).toBeNull();
  });
});
