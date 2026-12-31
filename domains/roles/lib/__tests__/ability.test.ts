import { subject } from "@casl/ability";
import type { Church, Event, Organiser, Series } from "@prisma/client";
import {
  buildAbility,
  canCreateSomewhere,
  newEventSubject,
  hasAnyGrant,
  isPlatformAdmin,
  type Action,
  type AppAbility,
} from "../ability";
import { ROLES } from "../roles";
import type { Grants } from "../grants";
import { grants } from "../../testing";

// Fixture hierarchy:
//   c1 -- s1 -- e2        c2 -- s3 -- e4
//      +- s2 -- e3
//      +- e1 (no series)
const church = (id: string) => subject("Church", { id } as Church);
const organiser = (id: string, churchId: string) =>
  subject("Organiser", { id, churchId } as Organiser);
const series = (
  id: string,
  churchId: string,
  organiserId: string | null = null
) => subject("Series", { id, churchId, organiserId } as Series);
const event = (
  id: string,
  churchId: string,
  seriesId: string | null = null,
  organiserId: string | null = null,
  isDraft = false
) =>
  subject("Event", { id, churchId, organiserId, seriesId, isDraft } as Event);

type Subj = Parameters<AppAbility["can"]>[1];

const C1 = church("c1");
const C2 = church("c2");
const S1 = series("s1", "c1");
const S2 = series("s2", "c1");
const S3 = series("s3", "c2");
const E1 = event("e1", "c1");
const E2 = event("e2", "c1", "s1");
const E3 = event("e3", "c1", "s2");
const E4 = event("e4", "c2", "s3");

// Organisers in c1, which also keeps hosting E1-E3 directly:
//   o1 ── s4 ── e5        o2 ── e7
//      └─ e6 (no series)
const O1 = organiser("o1", "c1");
const O2 = organiser("o2", "c1");
const O3 = organiser("o3", "c2");
const S4 = series("s4", "c1", "o1");
const E5 = event("e5", "c1", "s4", "o1");
const E6 = event("e6", "c1", null, "o1");
const E7 = event("e7", "c1", null, "o2");

// What each role on an Event may do there, lowest first.
const HELPER: Action[] = ["view_attendees"];
const EDITOR: Action[] = [...HELPER, "update"];
const MANAGER: Action[] = [
  ...EDITOR,
  "publish",
  "cancel",
  "delete",
  "manage_people",
];
const ALL_EVENT_ACTIONS: Action[] = ["create", ...MANAGER];
const NOT = (allowed: Action[]) =>
  ALL_EVENT_ACTIONS.filter((a) => !allowed.includes(a));

const may = (ability: AppAbility, actions: Action[], ...subjects: Subj[]) => {
  for (const s of subjects)
    for (const action of actions)
      expect([action, ability.can(action, s)]).toEqual([action, true]);
};
const mayNot = (
  ability: AppAbility,
  actions: Action[],
  ...subjects: Subj[]
) => {
  for (const s of subjects)
    for (const action of actions)
      expect([action, ability.can(action, s)]).toEqual([action, false]);
};

const as = (g: Parameters<typeof grants>[0]) => buildAbility(grants(g));

describe("guest", () => {
  const ability = buildAbility(null);

  it("may do nothing", () => {
    mayNot(ability, ALL_EVENT_ACTIONS, E1);
    expect(ability.can("update", C1)).toBe(false);
    expect(ability.can("create_event", "Church")).toBe(false);
    expect(hasAnyGrant(ability)).toBe(false);
  });
});

describe("member with no Grants", () => {
  const ability = as({});

  it("may do nothing", () => {
    expect(ability.can("create", E1)).toBe(false);
    expect(hasAnyGrant(ability)).toBe(false);
  });
});

describe("platform admin", () => {
  const ability = as({ isPlatformAdmin: true });

  it("may do everything everywhere", () => {
    may(ability, ALL_EVENT_ACTIONS, E4);
    expect(ability.can("manage_people", C2)).toBe(true);
    expect(ability.can("delete", S3)).toBe(true);
    expect(ability.can("manage", "all")).toBe(true);
    expect(hasAnyGrant(ability)).toBe(true);
    expect(isPlatformAdmin(ability)).toBe(true);
  });
});

describe("isPlatformAdmin", () => {
  it("is false for a guest and for every other Grant", () => {
    expect(isPlatformAdmin(buildAbility(null))).toBe(false);
    expect(
      isPlatformAdmin(
        as({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
      )
    ).toBe(false);
  });
});

describe("CHURCH_ADMIN on c1", () => {
  const ability = as({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

  it("runs the Church and chooses its team", () => {
    may(
      ability,
      ["update", "manage_people", "create_event", "create_series"],
      C1
    );
  });

  it("creates, edits, deletes and staffs its Organisers", () => {
    may(
      ability,
      ["update", "delete", "manage_people", "create_event", "create_series"],
      O1,
      O2
    );
    expect(ability.can("create", organiser("new", "c1"))).toBe(true);
  });

  it("is Manager of every Series and Event in the Church, Organisers' included", () => {
    may(ability, ALL_EVENT_ACTIONS, E1, E2, E3, E5, E6, E7);
    may(
      ability,
      [
        "create",
        "update",
        "delete",
        "manage_people",
        "view_attendees",
        "create_event",
      ],
      S1,
      S2,
      S4
    );
  });

  it("has no reach into another Church", () => {
    mayNot(ability, ["update", "manage_people"], C2);
    mayNot(ability, ["update"], S3, O3);
    mayNot(ability, ALL_EVENT_ACTIONS, E4);
    expect(ability.can("manage", "all")).toBe(false);
  });
});

describe("CHURCH_TEAM on c1", () => {
  const ability = as({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] });

  it("creates Events and Series hosted by the Church itself", () => {
    may(ability, ["create_event", "create_series"], C1);
    may(ability, ["create"], event("new", "c1"), series("new", "c1"));
  });

  it("runs nothing it did not create (the Creator Grant covers its own)", () => {
    mayNot(ability, NOT(["create"]), E1, E2, E5);
    mayNot(ability, ["update", "delete", "manage_people"], S1, C1);
  });

  it("can't create under an Organiser or in someone's Series", () => {
    mayNot(
      ability,
      ["create"],
      event("new", "c1", null, "o1"),
      series("new", "c1", "o1"),
      event("new", "c1", "s1")
    );
    mayNot(ability, ["create_event", "create_series"], O1);
    mayNot(ability, ["create_event"], S1);
  });

  it("has no reach into another Church", () => {
    mayNot(ability, ["create"], event("new", "c2"));
  });
});

describe("ORGANISER_ADMIN on o1", () => {
  const ability = as({
    organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
  });

  it("edits the Organiser and chooses its team, but can't delete it", () => {
    may(
      ability,
      ["update", "manage_people", "create_event", "create_series"],
      O1
    );
    expect(ability.can("delete", O1)).toBe(false);
  });

  it("is Manager of every Series and Event it hosts", () => {
    may(ability, ALL_EVENT_ACTIONS, E5, E6);
    may(
      ability,
      ["update", "delete", "manage_people", "view_attendees", "create_event"],
      S4
    );
    expect(ability.can("create", series("new", "c1", "o1"))).toBe(true);
  });

  it("can't host as the Church itself", () => {
    mayNot(ability, ["create"], event("new", "c1"), series("new", "c1"));
    mayNot(ability, ["create_event", "create_series"], C1);
  });

  it("has no reach into the Church's own or another Organiser's Events", () => {
    mayNot(ability, ["update"], E1, E2, E7, O2, C1);
  });
});

describe("ORGANISER_TEAM on o1", () => {
  const ability = as({
    organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
  });

  it("creates Events and Series for the Organiser only", () => {
    may(ability, ["create_event", "create_series"], O1);
    may(
      ability,
      ["create"],
      event("new", "c1", null, "o1"),
      series("new", "c1", "o1")
    );
  });

  it("runs nothing it did not create, and can't add sessions to its Series", () => {
    mayNot(ability, NOT(["create"]), E5, E6);
    mayNot(ability, ["create"], event("new", "c1", "s4", "o1"));
    mayNot(ability, ["create_event", "update"], S4);
    mayNot(ability, ["update", "manage_people"], O1);
  });

  it("can't create elsewhere", () => {
    mayNot(
      ability,
      ["create"],
      event("new", "c1"),
      event("new", "c1", null, "o2")
    );
  });
});

describe("SERIES_MANAGER on s1", () => {
  const ability = as({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] });

  it("runs the Series and adds its sessions", () => {
    may(
      ability,
      [
        "update",
        "cancel",
        "delete",
        "manage_people",
        "view_attendees",
        "create_event",
      ],
      S1
    );
    expect(ability.can("create", event("new", "c1", "s1"))).toBe(true);
  });

  it("is Manager of every session", () => {
    may(ability, MANAGER, E2);
  });

  it("can't create Series, or reach outside the Series", () => {
    expect(ability.can("create", series("new", "c1"))).toBe(false);
    mayNot(ability, ["update"], S2, E1, E3);
    mayNot(ability, ["create"], event("new", "c1"));
  });
});

describe("SERIES_EDITOR on s1", () => {
  const ability = as({ series: [{ seriesId: "s1", role: "SERIES_EDITOR" }] });

  it("edits the Series and is Editor of every session", () => {
    may(ability, ["update", "view_attendees"], S1);
    may(ability, EDITOR, E2);
  });

  it("can't add, publish, cancel or delete sessions, or choose people", () => {
    mayNot(ability, NOT(EDITOR), E2);
    mayNot(ability, ["cancel", "delete", "manage_people", "create_event"], S1);
  });
});

describe("SERIES_HELPER on s1", () => {
  const ability = as({ series: [{ seriesId: "s1", role: "SERIES_HELPER" }] });

  it("sees every session's attendees, and nothing more", () => {
    may(ability, HELPER, E2, S1);
    mayNot(ability, NOT(HELPER), E2);
    mayNot(ability, ["update"], S1);
    mayNot(ability, ["view_attendees"], E1, E3);
  });

  it("never reaches a draft session", () => {
    mayNot(ability, HELPER, event("draft", "c1", "s1", null, true));
    // An Event whose draft state isn't known is denied, not assumed published.
    mayNot(
      ability,
      HELPER,
      newEventSubject({ churchId: "c1", organiserId: null, seriesId: "s1" })
    );
  });
});

describe.each([
  ["EVENT_MANAGER", MANAGER],
  ["EVENT_EDITOR", EDITOR],
  ["EVENT_HELPER", HELPER],
] as const)("%s on e2", (role, allowed) => {
  const ability = as({ event: [{ eventId: "e2", role }] });

  it("does what its role allows on that Event", () => {
    may(ability, allowed, E2);
    mayNot(ability, NOT(allowed), E2);
  });

  it("never creates, and has no reach to other Events or the Series", () => {
    mayNot(ability, ["create"], E2, event("new", "c1", "s1"));
    mayNot(ability, ["view_attendees"], E1, E3);
    mayNot(ability, ["update", "view_attendees"], S1);
  });

  it("can reach the Manage pages", () => {
    expect(hasAnyGrant(ability)).toBe(true);
  });

  it("reaches the Event while a draft only if it may edit it", () => {
    const draft = event("e2", "c1", "s1", null, true);
    if (allowed.includes("update")) may(ability, allowed, draft);
    else mayNot(ability, HELPER, draft);
  });
});

describe("Grants are additive", () => {
  it("combines Grants across levels", () => {
    const ability = as({
      church: [{ churchId: "c2", role: "CHURCH_TEAM" }],
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
      event: [{ eventId: "e3", role: "EVENT_EDITOR" }],
    });
    expect(ability.can("create", event("new", "c2"))).toBe(true);
    expect(ability.can("create", E2)).toBe(true);
    expect(ability.can("update", E3)).toBe(true);
    expect(ability.can("cancel", E3)).toBe(false);
    expect(ability.can("create", event("new", "c1"))).toBe(false);
  });

  it("a lower Grant never narrows a higher one", () => {
    const ability = as({
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
      event: [{ eventId: "e2", role: "EVENT_HELPER" }],
    });
    may(ability, MANAGER, E2);
  });
});

// The `create_event` picker rules must agree exactly with the Event `create`
// rules, or a picker would offer a target the write path then rejects.
describe("create_event agrees with Event create", () => {
  const churches = [{ id: "c1" }, { id: "c2" }];
  const organisers = [
    { id: "o1", churchId: "c1" },
    { id: "o2", churchId: "c1" },
    { id: "o3", churchId: "c2" },
  ];
  const allSeries = [
    { id: "s1", churchId: "c1", organiserId: null },
    { id: "s2", churchId: "c1", organiserId: null },
    { id: "s3", churchId: "c2", organiserId: null },
    { id: "s4", churchId: "c1", organiserId: "o1" },
  ];

  const cases: Array<[string, Grants]> = [
    ["guest-like", grants({})],
    ["platform admin", grants({ isPlatformAdmin: true })],
    ...ROLES.CHURCH.map((role): [string, Grants] => [
      role,
      grants({ church: [{ churchId: "c1", role }] }),
    ]),
    ...ROLES.ORGANISER.map((role): [string, Grants] => [
      role,
      grants({ organiser: [{ organiserId: "o1", role }] }),
    ]),
    ...ROLES.SERIES.map((role): [string, Grants] => [
      role,
      grants({ series: [{ seriesId: "s1", role }] }),
    ]),
    ...ROLES.EVENT.map((role): [string, Grants] => [
      role,
      grants({ event: [{ eventId: "e2", role }] }),
    ]),
    [
      "mixed",
      grants({
        church: [{ churchId: "c2", role: "CHURCH_TEAM" }],
        organiser: [{ organiserId: "o2", role: "ORGANISER_ADMIN" }],
        series: [{ seriesId: "s2", role: "SERIES_MANAGER" }],
      }),
    ],
  ];

  it.each(cases)("%s: create_series agrees with Series create", (_name, g) => {
    const ability = buildAbility(g);
    for (const c of churches) {
      expect(ability.can("create_series", church(c.id))).toBe(
        ability.can("create", series("new", c.id))
      );
    }
    for (const o of organisers) {
      expect(ability.can("create_series", organiser(o.id, o.churchId))).toBe(
        ability.can("create", series("new", o.churchId, o.id))
      );
    }
  });

  it.each(cases)("%s", (_name, g) => {
    const ability = buildAbility(g);
    for (const c of churches) {
      expect(ability.can("create_event", church(c.id))).toBe(
        ability.can("create", event("new", c.id, null))
      );
    }
    for (const o of organisers) {
      expect(ability.can("create_event", organiser(o.id, o.churchId))).toBe(
        ability.can("create", event("new", o.churchId, null, o.id))
      );
    }
    for (const s of allSeries) {
      expect(
        ability.can("create_event", series(s.id, s.churchId, s.organiserId))
      ).toBe(
        ability.can("create", event("new", s.churchId, s.id, s.organiserId))
      );
    }
  });
});

// The nav layout asks "can they do X anywhere?" with subject-type checks.
describe("subject-type checks mean 'somewhere'", () => {
  it("manage_people on Church: Church admins only", () => {
    expect(
      as({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] }).can(
        "manage_people",
        "Church"
      )
    ).toBe(true);
    expect(
      as({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] }).can(
        "manage_people",
        "Church"
      )
    ).toBe(false);
  });

  it("create on Series: Church and Organiser roles, not Series or Event roles", () => {
    expect(
      as({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] }).can(
        "create",
        "Series"
      )
    ).toBe(true);
    expect(
      as({ organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }] }).can(
        "create",
        "Series"
      )
    ).toBe(true);
    expect(
      as({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] }).can(
        "create",
        "Series"
      )
    ).toBe(false);
    expect(
      as({ event: [{ eventId: "e1", role: "EVENT_MANAGER" }] }).can(
        "create",
        "Series"
      )
    ).toBe(false);
  });
});

describe("canCreateSomewhere", () => {
  it.each([
    [{ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] }, true],
    [{ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] }, true],
    [{ organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }] }, true],
    [{ isPlatformAdmin: true }, true],
    [{ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] }, false],
    [{ event: [{ eventId: "e1", role: "EVENT_MANAGER" }] }, false],
    [{}, false],
  ] as const)("%j may create Events: %s", (g, expected) => {
    const ability = as(g as Parameters<typeof grants>[0]);
    expect(canCreateSomewhere(ability, "create_event")).toBe(expected);
    expect(canCreateSomewhere(ability, "create_series")).toBe(expected);
  });
});
