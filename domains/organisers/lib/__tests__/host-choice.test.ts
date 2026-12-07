import {
  CHURCH_ITSELF,
  hostOptions,
  settleHost,
  withCurrentHost,
} from "../host-choice";

const big = {
  id: "c1",
  name: "St. Mary",
  hostsDirectly: true,
  organisers: [
    { id: "o1", name: "Youth" },
    { id: "o2", name: "Choir" },
  ],
};
const asYouthOnly = {
  ...big,
  hostsDirectly: false,
  organisers: [{ id: "o1", name: "Youth" }],
};
const small = {
  id: "c2",
  name: "St. Mark",
  hostsDirectly: true,
  organisers: [],
};

describe("hostOptions", () => {
  it("offers the Church itself, then its Organisers", () => {
    expect(hostOptions(big)).toEqual([
      { value: CHURCH_ITSELF, label: "St. Mary" },
      { value: "o1", label: "Youth" },
      { value: "o2", label: "Choir" },
    ]);
  });

  it("offers a small Church only itself", () => {
    expect(hostOptions(small)).toEqual([
      { value: CHURCH_ITSELF, label: "St. Mark" },
    ]);
  });

  it("offers nothing before a Church is chosen", () => {
    expect(hostOptions(undefined)).toEqual([]);
  });
});

describe("settleHost", () => {
  it("defaults to the Church itself when the user may host as it", () => {
    expect(settleHost(big, undefined)).toBeNull();
  });

  it("defaults to the user's Organiser when they may not", () => {
    expect(settleHost(asYouthOnly, undefined)).toBe("o1");
    expect(settleHost(asYouthOnly, null)).toBe("o1");
  });

  it("keeps a choice still on offer", () => {
    expect(settleHost(big, "o2")).toBe("o2");
  });

  it("drops an Organiser of another Church", () => {
    expect(settleHost(small, "o1")).toBeNull();
  });
});

describe("withCurrentHost", () => {
  const church = { id: "c1", name: "St. Mary" };

  it("keeps a draft's Organiser on offer when the user may not create there", () => {
    expect(
      withCurrentHost([small], church, { id: "o1", name: "Youth" })
    ).toEqual([
      {
        id: "c1",
        name: "St. Mary",
        hostsDirectly: false,
        organisers: [{ id: "o1", name: "Youth" }],
      },
      small,
    ]);
  });

  it("keeps the Church itself on offer for a draft it hosts", () => {
    expect(withCurrentHost([asYouthOnly], church, null)).toEqual([
      { ...asYouthOnly, hostsDirectly: true },
    ]);
  });

  it("changes nothing already on offer", () => {
    expect(withCurrentHost([big], church, { id: "o2", name: "Choir" })).toEqual(
      [big]
    );
  });
});
