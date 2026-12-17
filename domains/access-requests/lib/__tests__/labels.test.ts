import { requesterName } from "../labels";

describe("requesterName", () => {
  it("is their name, or Someone without one", () => {
    expect(requesterName("Mina")).toBe("Mina");
    expect(requesterName(null)).toBe("Someone");
    expect(requesterName("")).toBe("Someone");
  });
});
