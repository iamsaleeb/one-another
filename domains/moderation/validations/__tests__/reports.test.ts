import { submitReportSchema } from "../reports";

const event = { type: "EVENT", id: "e1" };

describe("submitReportSchema", () => {
  it("takes a reason alone, and trims a note", () => {
    expect(
      submitReportSchema.parse({ target: event, reason: "SPAM", note: "  " })
    ).toEqual({ target: event, reason: "SPAM", note: "" });
  });

  it.each([
    ["no reason", { target: event }, "Choose a reason"],
    [
      "something else, unexplained",
      { target: event, reason: "OTHER", note: " " },
      "Tell us what's wrong",
    ],
    [
      "a note over 500 characters",
      { target: event, reason: "SPAM", note: "x".repeat(501) },
      "Must be 500 characters or fewer",
    ],
  ])("refuses %s", (_label, input, message) => {
    const { error } = submitReportSchema.safeParse(input);
    expect(error?.issues.map((i) => i.message)).toEqual([message]);
  });

  it("needs to know where a person was seen", () => {
    const person = { target: { type: "USER", id: "u1" }, reason: "SPAM" };
    expect(submitReportSchema.safeParse(person).success).toBe(false);
    expect(
      submitReportSchema.safeParse({ ...person, seenOn: event }).success
    ).toBe(true);
  });
});
