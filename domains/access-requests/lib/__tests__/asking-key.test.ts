import { askingKey, parseAskingKey } from "../asking-key";

describe("askingKey", () => {
  it("names one asking of a request, and reads back", () => {
    const asking = { id: "r1", updatedAt: new Date("2026-12-01T10:00:00Z") };
    expect(askingKey(asking)).toBe(`r1:${asking.updatedAt.getTime()}`);
    expect(parseAskingKey(askingKey(asking))).toEqual(asking);
  });

  it("reads nothing from a key of another shape", () => {
    expect(parseAskingKey("r1")).toBeNull();
    expect(parseAskingKey("r1:soon")).toBeNull();
  });
});
