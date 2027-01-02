import { buildAbility } from "@/domains/roles/lib/ability";
import {
  grants,
  platformAdmin,
  type GrantsFixture,
} from "@/domains/roles/testing";
import {
  mayAddSession,
  mayOpenSeries,
  seriesDecisions,
  type DecidedSeries,
  type SeriesDecisions,
} from "../decisions";

const THEN = new Date("2030-06-01T10:00:00.000Z");

const running: DecidedSeries = {
  id: "s1",
  churchId: "c1",
  organiserId: "o1",
  cancelledAt: null,
  removedAt: null,
  _count: { events: 3 },
};
const unpublished = { _count: { events: 0 } };

const states = {
  running,
  "without a published session": { ...running, ...unpublished },
  cancelled: { ...running, cancelledAt: THEN },
  "cancelled, without a published session": {
    ...running,
    ...unpublished,
    cancelledAt: THEN,
  },
  removed: { ...running, removedAt: THEN },
  "removed, without a published session": {
    ...running,
    ...unpublished,
    removedAt: THEN,
  },
  "cancelled, then removed": {
    ...running,
    cancelledAt: THEN,
    removedAt: THEN,
  },
} satisfies Record<string, DecidedSeries>;

const role = (fixture: GrantsFixture) => buildAbility(grants(fixture));
const viewers = {
  guest: buildAbility(null),
  member: role({}),
  sessionManager: role({ event: [{ eventId: "e1", role: "EVENT_MANAGER" }] }),
  helper: role({ series: [{ seriesId: "s1", role: "SERIES_HELPER" }] }),
  editor: role({ series: [{ seriesId: "s1", role: "SERIES_EDITOR" }] }),
  manager: role({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] }),
  churchTeam: role({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] }),
  churchAdmin: role({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] }),
  organiserTeam: role({
    organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
  }),
  organiserAdmin: role({
    organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
  }),
  platformAdmin: buildAbility(platformAdmin()),
};

type Decision = keyof SeriesDecisions;
type Expected = Record<"anyone" | "editor" | "manager", Decision[]>;

const TAKES_PEOPLE: Decision[] = ["mayFollow", "mayUnfollow", "takesHelpers"];

// What each viewer may do, on top of the ones before them. Running one session,
// helping, or being on the team of its Church or Organiser adds nothing here.
// Their admins, and a platform admin, may do what a Manager may.
const table: Record<keyof typeof states, Expected> = {
  running: {
    anyone: ["mayOpen", "mayShare", ...TAKES_PEOPLE],
    editor: ["mayEdit"],
    manager: ["mayCancel", "mayAddSession", "mayManagePeople"],
  },
  "without a published session": {
    anyone: ["mayOpen", "mayShare", ...TAKES_PEOPLE],
    editor: ["mayEdit"],
    manager: ["mayDelete", "mayAddSession", "mayManagePeople"],
  },
  cancelled: {
    anyone: ["mayOpen", "mayShare", "mayUnfollow"],
    editor: [],
    manager: ["mayUncancel", "mayManagePeople"],
  },
  "cancelled, without a published session": {
    anyone: ["mayOpen", "mayShare", "mayUnfollow"],
    editor: [],
    manager: ["mayUncancel", "mayDelete", "mayManagePeople"],
  },
  removed: { anyone: [], editor: ["mayOpen"], manager: [] },
  "removed, without a published session": {
    anyone: [],
    editor: ["mayOpen"],
    manager: [],
  },
  "cancelled, then removed": { anyone: [], editor: ["mayOpen"], manager: [] },
};

const allowed = (decisions: SeriesDecisions) =>
  Object.entries(decisions)
    .filter(([, may]) => may)
    .map(([name]) => name)
    .sort();

describe.each(Object.keys(states) as Array<keyof typeof states>)(
  "%s",
  (state) => {
    const { anyone, editor, manager } = table[state];
    const expected = {
      guest: anyone,
      member: anyone,
      sessionManager: anyone,
      helper: anyone,
      editor: [...anyone, ...editor],
      manager: [...anyone, ...editor, ...manager],
      churchTeam: anyone,
      churchAdmin: [...anyone, ...editor, ...manager],
      organiserTeam: anyone,
      organiserAdmin: [...anyone, ...editor, ...manager],
      platformAdmin: [...anyone, ...editor, ...manager],
    };

    it.each(Object.keys(viewers) as Array<keyof typeof viewers>)(
      "%s",
      (viewer) => {
        const ability = viewers[viewer];
        const decisions = seriesDecisions(states[state], ability);
        expect(allowed(decisions)).toEqual([...expected[viewer]].sort());
        // Asked alone, by pages that load less of the Series.
        expect(mayOpenSeries(states[state], ability)).toBe(decisions.mayOpen);
        expect(mayAddSession(states[state], ability)).toBe(
          decisions.mayAddSession
        );
      }
    );
  }
);
