import { isSnoozed, snooze } from "../snooze";

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

describe("snooze", () => {
  it("lasts as long as asked", () => {
    snooze("push-drawer", 14);

    expect(isSnoozed("push-drawer")).toBe(true);
    expect(isSnoozed("push-drawer", inDays(13))).toBe(true);
    expect(isSnoozed("push-drawer", inDays(15))).toBe(false);
  });

  it("keeps the two apart", () => {
    snooze("push-drawer", 14);

    expect(isSnoozed("push-card")).toBe(false);
  });

  // Review Focus 4.
  it("ignores what it can't read", () => {
    snooze("push-drawer", 14);
    for (const key of Object.keys(localStorage))
      localStorage.setItem(key, "junk");

    expect(isSnoozed("push-drawer")).toBe(false);
  });

  it("does without storage when it is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    expect(() => snooze("push-drawer", 14)).not.toThrow();
    expect(isSnoozed("push-drawer")).toBe(false);
  });
});
