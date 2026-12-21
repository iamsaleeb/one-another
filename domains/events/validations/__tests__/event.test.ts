import { z } from "zod";
import {
  createEventSchema,
  saveDraftSchema,
} from "@/domains/events/validations/event";

const validInput = {
  title: "Sunday Worship",
  date: "2026-04-06",
  time: "09:00",
  endDate: "2026-04-06",
  endTime: "11:00",
  location: "Main Hall",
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

  it("accepts an Event with no location details", () => {
    const result = createEventSchema.safeParse({ ...validInput, location: "" });
    expect(result.success).toBe(true);
  });

  it("needs an address when it is not at the church", () => {
    const elsewhere = { ...validInput, atChurch: false };
    expect(createEventSchema.safeParse(elsewhere).success).toBe(false);
    expect(
      createEventSchema.safeParse({ ...elsewhere, address: null }).success
    ).toBe(false);
    expect(
      createEventSchema.safeParse({
        ...elsewhere,
        address: { id: "a1", label: "12 Main St" },
      }).success
    ).toBe(true);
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

  it.each(["", "10", "10.5", "10.50", "0"])("accepts the price %p", (price) => {
    expect(createEventSchema.safeParse({ ...validInput, price }).success).toBe(
      true
    );
  });

  it.each(["dd", "10.505", "1x5", "-1", "ten", "10."])(
    "rejects the price %p",
    (price) => {
      const result = createEventSchema.safeParse({ ...validInput, price });
      expect(result.success).toBe(false);
      if (!result.success)
        expect(z.flattenError(result.error).fieldErrors.price).toBeDefined();
    }
  );

  it("rejects an empty description", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      description: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("Category details in the Event form", () => {
  const agendaItem = { id: "a1", date: "2030-06-01", title: "Worship" };

  it("checks details against the Category the form names", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      category: "CAMP",
      details: { agenda: [{ ...agendaItem, title: "" }] },
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toContainEqual(
      expect.objectContaining({ path: ["details", "agenda", 0, "title"] })
    );
  });

  it("reports details issues even when other fields fail too", () => {
    const result = createEventSchema.safeParse({
      ...validInput,
      title: undefined,
      category: "CAMP",
      details: { agenda: [{ ...agendaItem, date: "soon" }] },
    });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(
      expect.arrayContaining(["title", "details"])
    );
  });

  it("lets a draft hold half-filled details", () => {
    expect(
      saveDraftSchema.safeParse({
        category: "CAMP",
        details: { agenda: [{ id: "a1" }] },
      }).success
    ).toBe(true);
  });

  it("ignores details for a Category without any", () => {
    expect(
      createEventSchema.safeParse({ ...validInput, details: { agenda: 1 } })
        .success
    ).toBe(true);
  });
});
