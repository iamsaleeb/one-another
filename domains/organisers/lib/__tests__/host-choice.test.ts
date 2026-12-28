import {
  CHURCH_ITSELF,
  hostOptions,
  settleHost,
  withCurrentHost,
  showsHost,
} from "../host-choice";
import type { HostTarget } from "@/domains/roles/lib/host-target";

const big: HostTarget = {
  id: "c1",
  name: "St. Mary",
  hostsDirectly: true,
  organisers: [
    { id: "o1", name: "Youth", mine: false },
    { id: "o2", name: "Choir", mine: false },
  ],
};
const asYouthOnly: HostTarget = {
  ...big,
  hostsDirectly: false,
  organisers: [{ id: "o1", name: "Youth", mine: true }],
};
const small: HostTarget = {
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

describe("showsHost", () => {
  it("shows a choice", () => {
    expect(showsHost(big)).toBe(true);
  });

  it("shows a sole Organiser", () => {
    expect(showsHost(asYouthOnly)).toBe(true);
  });

  it("hides when the host can only be the Church", () => {
    expect(showsHost({ ...big, organisers: [] })).toBe(false);
    expect(showsHost(undefined)).toBe(false);
  });
});

describe("settleHost", () => {
  it("defaults to the Church itself when the user may host as it", () => {
    expect(settleHost(big, undefined)).toBeNull();
  });

  it("defaults to the user's only own Organiser, even when they may host as the Church", () => {
    const leader: HostTarget = {
      ...big,
      organisers: [big.organisers[0]!, { ...big.organisers[1]!, mine: true }],
    };
    expect(settleHost(leader, undefined)).toBe("o2");
  });

  it("defaults to the Church itself when the user holds Grants on several Organisers", () => {
    const both: HostTarget = {
      ...big,
      organisers: big.organisers.map((o) => ({ ...o, mine: true })),
    };
    expect(settleHost(both, undefined)).toBeNull();
  });

  it("keeps the Church itself when the user chose it", () => {
    const leader: HostTarget = {
      ...big,
      organisers: [{ ...big.organisers[0]!, mine: true }],
    };
    expect(settleHost(leader, null)).toBeNull();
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
        organisers: [{ id: "o1", name: "Youth", mine: false }],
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
