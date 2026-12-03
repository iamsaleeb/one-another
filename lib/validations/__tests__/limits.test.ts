import {
  cancelEventSchema,
  createEventSchema,
  registrationFormSchema,
  saveDraftSchema,
} from "@/domains/events/validations/event";
import {
  questionFormSchema,
  questionSchema,
} from "@/domains/events/questions/validations";
import { createSeriesSchema } from "@/domains/series/validations/series";
import { onboardingSchema } from "@/domains/profile/validations/onboarding";
import { SubmitRequestSchema } from "@/domains/access-requests/validations/requests";
import { LIMITS } from "../limits";

const long = (n: number) => "a".repeat(n + 1);

const event = {
  title: "Sunday Worship",
  date: "2026-04-06",
  time: "09:00",
  endDate: "2026-04-06",
  endTime: "11:00",
  location: "Main Hall",
  host: "Pastor John",
  tag: "Worship",
  description: "Weekly Sunday service",
};

const series = {
  name: "Bible Study",
  description: "Weekly",
  cadence: "WEEKLY" as const,
  location: "Room 101",
  host: "Pastor John",
  tag: "Bible Study",
  churchId: "ch-1",
};

const question = {
  type: "MULTIPLE_CHOICE" as const,
  label: "Pick one",
  options: ["A"],
};

describe("text limits", () => {
  it.each([
    ["title", LIMITS.title],
    ["location", LIMITS.shortText],
    ["host", LIMITS.shortText],
    ["tag", LIMITS.category],
    ["description", LIMITS.description],
  ])("caps an Event's %s at %i characters", (field, max) => {
    const at = { ...event, [field]: "a".repeat(max) };
    expect(createEventSchema.safeParse(at).success).toBe(true);
    const over = { ...event, [field]: long(max) };
    expect(createEventSchema.safeParse(over).success).toBe(false);
    expect(saveDraftSchema.safeParse(over).success).toBe(false);
  });

  it("caps a Series' name and description", () => {
    expect(
      createSeriesSchema.safeParse({ ...series, name: long(LIMITS.title) })
        .success
    ).toBe(false);
    expect(
      createSeriesSchema.safeParse({
        ...series,
        description: long(LIMITS.description),
      }).success
    ).toBe(false);
  });

  it("caps question labels, options and counts", () => {
    expect(
      questionSchema.safeParse({ ...question, label: long(LIMITS.shortText) })
        .success
    ).toBe(false);
    const tooManyOptions = Array.from(
      { length: LIMITS.options + 1 },
      (_, i) => `${i}`
    );
    expect(
      questionSchema.safeParse({ ...question, options: tooManyOptions }).success
    ).toBe(false);
    expect(
      createEventSchema.safeParse({
        ...event,
        questions: Array.from({ length: LIMITS.questions + 1 }, () => question),
      }).success
    ).toBe(false);
    expect(
      questionFormSchema.safeParse({
        type: "MULTIPLE_CHOICE",
        label: "Pick",
        required: false,
        options: tooManyOptions.map((value) => ({ value })),
      }).success
    ).toBe(false);
  });

  it("caps cancellation reasons, registration notes and request messages", () => {
    expect(
      cancelEventSchema.safeParse({ reason: long(LIMITS.message) }).success
    ).toBe(false);
    expect(
      registrationFormSchema.safeParse({ notes: long(LIMITS.notes) }).success
    ).toBe(false);
    expect(
      SubmitRequestSchema.safeParse({
        resourceType: "EVENT",
        resourceId: "e1",
        message: long(280),
      }).success
    ).toBe(false);
  });
});

describe("capacity", () => {
  it(`is at most ${LIMITS.capacity}`, () => {
    expect(
      createEventSchema.safeParse({ ...event, capacity: LIMITS.capacity })
        .success
    ).toBe(true);
    expect(
      createEventSchema.safeParse({ ...event, capacity: LIMITS.capacity + 1 })
        .success
    ).toBe(false);
  });
});

describe("trimming", () => {
  it("rejects a name that is only spaces", () => {
    expect(onboardingSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("stores a name without surrounding spaces", () => {
    const parsed = onboardingSchema.parse({ name: "  Anna  " });
    expect(parsed.name).toBe("Anna");
  });

  it("rejects an Event title that is only spaces", () => {
    expect(
      createEventSchema.safeParse({ ...event, title: "   " }).success
    ).toBe(false);
  });

  it("leaves draft text as typed", () => {
    expect(saveDraftSchema.parse({ ...event, title: "Draft " }).title).toBe(
      "Draft "
    );
  });
});
