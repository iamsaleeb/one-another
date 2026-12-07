import { z } from "zod";
import {
  createEventSchema,
  parseEventMetadata,
} from "@/domains/events/validations/event";

const validInput = {
  title: "Sunday Worship",
  date: "2026-04-06",
  time: "09:00",
  endDate: "2026-04-06",
  endTime: "11:00",
  location: "Main Hall",
  host: "Pastor John",
  category: "YOUTH_MEETING",
  description: "Weekly Sunday service",
};

describe("createEventSchema", () => {
  it("accepts a fully valid input", () => {
    expect(createEventSchema.safeParse(validInput).success).toBe(true);
  });

  it("accepts optional churchId and seriesId", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      churchId: "ch-1",
      seriesId: "ser-1",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty title", () => {
    const result = createEventSchema.safeParse({ ...validInput, title: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(z.flattenError(result.error).fieldErrors.title).toBeDefined();
  });

  it("rejects an empty date", () => {
    const result = createEventSchema.safeParse({ ...validInput, date: "" });
    expect(result.success).toBe(false);
  });

  it("rejects a non-ISO date", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      date: "06/04/2026",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty time", () => {
    const result = createEventSchema.safeParse({ ...validInput, time: "" });
    expect(result.success).toBe(false);
  });

  it("rejects a non-ISO time", () => {
    const result = createEventSchema.safeParse({ ...validInput, time: "9am" });
    expect(result.success).toBe(false);
  });

  it("accepts a valid datetimeISO", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      datetimeISO: "2026-04-06T09:00:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed datetimeISO", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      datetimeISO: "not-a-datetime",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty location", () => {
    const result = createEventSchema.safeParse({ ...validInput, location: "" });
    expect(result.success).toBe(false);
  });

  it("rejects an empty host", () => {
    const result = createEventSchema.safeParse({ ...validInput, host: "" });
    expect(result.success).toBe(false);
  });

  it("rejects an empty category", () => {
    const result = createEventSchema.safeParse({ ...validInput, category: "" });
    expect(result.success).toBe(false);
  });

  it("rejects a Category label in place of its id", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      category: "Camp",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty description", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      description: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("parseEventMetadata", () => {
  const agenda = [{ id: "1", date: "2026-08-09", title: "Morning session" }];

  it("parses a camp's agenda", () => {
    expect(parseEventMetadata({ camp: { agenda } })).toEqual({
      camp: { agenda },
    });
  });

  it.each([null, undefined, {}, 42, "invalid"])(
    "reads %p as no content",
    (raw) => {
      expect(parseEventMetadata(raw)).toEqual({});
    }
  );

  it("ignores keys it no longer holds, such as registration rules", () => {
    expect(
      parseEventMetadata({
        registration: { capacity: 5 },
        camp: { allowPartialRegistration: true, agenda },
      })
    ).toEqual({ camp: { agenda } });
  });

  it("drops camp entirely when camp is not an object", () => {
    expect(parseEventMetadata({ camp: "invalid" }).camp).toBeUndefined();
  });

  it("returns an empty agenda when the agenda is malformed", () => {
    expect(parseEventMetadata({ camp: { agenda: "nope" } }).camp).toEqual({
      agenda: [],
    });
  });
});
