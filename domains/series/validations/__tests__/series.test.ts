import { z } from "zod";
import { createSeriesSchema } from "@/domains/series/validations/series";

const validInput = {
  name: "Weekly Bible Study",
  description: "A weekly deep dive into scripture",
  cadence: "WEEKLY" as const,
  location: "Room 101",
  host: "Pastor John",
  category: "BIBLE_STUDY",
  churchId: "ch-1",
};

describe("createSeriesSchema", () => {
  it("accepts a fully valid input", () => {
    expect(createSeriesSchema.safeParse(validInput).success).toBe(true);
  });

  it("accepts all valid cadence values", () => {
    for (const cadence of [
      "WEEKLY",
      "BIWEEKLY",
      "MONTHLY",
      "CUSTOM",
    ] as const) {
      expect(
        createSeriesSchema.safeParse({ ...validInput, cadence }).success
      ).toBe(true);
    }
  });

  it("requires a churchId", () => {
    const { churchId: _, ...withoutChurch } = validInput;
    const result = createSeriesSchema.safeParse(withoutChurch);
    expect(result.success).toBe(false);
    if (!result.success)
      expect(z.flattenError(result.error).fieldErrors.churchId).toBeDefined();
  });

  it("rejects an empty churchId", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      churchId: "",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(z.flattenError(result.error).fieldErrors.churchId).toBeDefined();
  });

  it("rejects an empty name", () => {
    const result = createSeriesSchema.safeParse({ ...validInput, name: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(z.flattenError(result.error).fieldErrors.name).toBeDefined();
  });

  it("rejects an empty description", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      description: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid cadence", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      cadence: "DAILY",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(z.flattenError(result.error).fieldErrors.cadence).toBeDefined();
  });

  it("rejects an empty location", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      location: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty host", () => {
    const result = createSeriesSchema.safeParse({ ...validInput, host: "" });
    expect(result.success).toBe(false);
  });

  it("rejects an empty category", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      category: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a Category label in place of its id", () => {
    const result = createSeriesSchema.safeParse({
      ...validInput,
      category: "Camp",
    });
    expect(result.success).toBe(false);
  });
});
