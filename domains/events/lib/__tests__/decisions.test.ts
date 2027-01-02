import { buildAbility } from "@/domains/roles/lib/ability";
import {
  grants,
  platformAdmin,
  type GrantsFixture,
} from "@/domains/roles/testing";
import {
  eventDecisions,
  type DecidedEvent,
  type EventDecisions,
} from "../decisions";

const NOW = new Date("2030-06-01T10:00:00.000Z");
const hours = (n: number) => new Date(NOW.getTime() + n * 3_600_000);

const upcoming: DecidedEvent = {
  id: "e1",
  churchId: "c1",
  organiserId: null,
  seriesId: "s1",
  isDraft: false,
  datetime: hours(24),
  endDatetime: hours(26),
  cancelledAt: null,
  removedAt: null,
  series: { removedAt: null, cancelledAt: null },
  requiresRegistration: true,
};
const live = { datetime: hours(-1), endDatetime: hours(1) };
const over = { datetime: hours(-3), endDatetime: hours(-1) };

const states = {
  draft: { ...upcoming, isDraft: true },
  "cancelled draft": { ...upcoming, isDraft: true, cancelledAt: hours(-9) },
  upcoming,
  "upcoming, without registration": {
    ...upcoming,
    requiresRegistration: false,
  },
  live: { ...upcoming, ...live },
  ended: { ...upcoming, ...over },
  cancelled: { ...upcoming, cancelledAt: hours(-9) },
  "cancelled, then ended": { ...upcoming, ...over, cancelledAt: hours(-9) },
  removed: { ...upcoming, removedAt: hours(-9) },
  "in a removed Series": {
    ...upcoming,
    series: { removedAt: hours(-9), cancelledAt: null },
  },
  "cancelled, in a cancelled Series": {
    ...upcoming,
    cancelledAt: hours(-9),
    series: { removedAt: null, cancelledAt: hours(-9) },
  },
  // It carries on when the Series is cancelled.
  "live, in a cancelled Series": {
    ...upcoming,
    ...live,
    series: { removedAt: null, cancelledAt: hours(-0.5) },
  },
  "in no Series": { ...upcoming, seriesId: null, series: null },
  "a draft in a cancelled Series": {
    ...upcoming,
    isDraft: true,
    series: { removedAt: null, cancelledAt: hours(-9) },
  },
} satisfies Record<string, DecidedEvent>;

const role = (fixture: GrantsFixture) => buildAbility(grants(fixture));
const viewers = {
  guest: buildAbility(null),
  member: role({}),
  helper: role({ event: [{ eventId: "e1", role: "EVENT_HELPER" }] }),
  editor: role({ event: [{ eventId: "e1", role: "EVENT_EDITOR" }] }),
  manager: role({ event: [{ eventId: "e1", role: "EVENT_MANAGER" }] }),
  platformAdmin: buildAbility(platformAdmin()),
};

type Decision = keyof EventDecisions;
type Expected = Record<"anyone" | "helper" | "editor" | "manager", Decision[]>;

const JOINABLE: Decision[] = ["mayJoin", "mayLeave", "maySave", "mayUnsave"];
const IN_SERIES: Decision[] = [...JOINABLE, "mayFollowSeries"];
const CALLED_OFF: Decision[] = ["mayLeave", "mayUnsave"];

// What each viewer may do, on top of the ones before them. A platform admin
// may do what a Manager may.
const table: Record<keyof typeof states, Expected> = {
  draft: {
    anyone: [],
    helper: [],
    editor: ["mayOpen", "mayEdit", "mayViewResponses"],
    manager: ["mayDelete", "mayManagePeople"],
  },
  "cancelled draft": {
    anyone: [],
    helper: [],
    editor: ["mayOpen", "mayEdit", "mayViewResponses"],
    manager: ["mayDelete", "mayUncancel", "mayManagePeople"],
  },
  upcoming: {
    anyone: ["mayOpen", "mayShare", ...IN_SERIES],
    helper: ["mayViewResponses"],
    editor: ["mayEdit"],
    manager: ["mayCancel", "mayManagePeople"],
  },
  "upcoming, without registration": {
    anyone: ["mayOpen", "mayShare", "maySave", "mayUnsave", "mayFollowSeries"],
    helper: ["mayViewResponses"],
    editor: ["mayEdit"],
    manager: ["mayCancel", "mayManagePeople"],
  },
  live: {
    anyone: ["mayOpen", "mayShare", ...IN_SERIES],
    helper: ["mayViewResponses"],
    editor: [],
    manager: ["mayManagePeople"],
  },
  ended: {
    anyone: ["mayOpen", "mayShare"],
    helper: ["mayViewResponses"],
    editor: [],
    manager: ["mayManagePeople"],
  },
  cancelled: {
    anyone: ["mayOpen", "mayShare", ...CALLED_OFF],
    helper: ["mayViewResponses"],
    editor: ["mayEdit"],
    manager: ["mayUncancel", "mayManagePeople"],
  },
  "cancelled, then ended": {
    anyone: ["mayOpen", "mayShare", ...CALLED_OFF],
    helper: ["mayViewResponses"],
    editor: [],
    manager: ["mayManagePeople"],
  },
  // It comes back only with its Series.
  "cancelled, in a cancelled Series": {
    anyone: ["mayOpen", "mayShare", ...CALLED_OFF],
    helper: ["mayViewResponses"],
    editor: [],
    manager: ["mayManagePeople"],
  },
  "live, in a cancelled Series": {
    anyone: ["mayOpen", "mayShare", ...JOINABLE],
    helper: ["mayViewResponses"],
    editor: [],
    manager: ["mayManagePeople"],
  },
  "in no Series": {
    anyone: ["mayOpen", "mayShare", ...JOINABLE],
    helper: ["mayViewResponses"],
    editor: ["mayEdit"],
    manager: ["mayCancel", "mayManagePeople"],
  },
  "a draft in a cancelled Series": {
    anyone: [],
    helper: [],
    editor: ["mayOpen", "mayEdit", "mayViewResponses"],
    manager: ["mayDelete", "mayManagePeople"],
  },
  removed: { anyone: [], helper: [], editor: ["mayOpen"], manager: [] },
  "in a removed Series": {
    anyone: [],
    helper: [],
    editor: ["mayOpen"],
    manager: [],
  },
};

const allowed = (decisions: EventDecisions) =>
  Object.entries(decisions)
    .filter(([, may]) => may)
    .map(([name]) => name)
    .sort();

describe.each(Object.keys(states) as Array<keyof typeof states>)(
  "%s",
  (state) => {
    const { anyone, helper, editor, manager } = table[state];
    const expected = {
      guest: anyone,
      member: anyone,
      helper: [...anyone, ...helper],
      editor: [...anyone, ...helper, ...editor],
      manager: [...anyone, ...helper, ...editor, ...manager],
      platformAdmin: [...anyone, ...helper, ...editor, ...manager],
    };

    it.each(Object.keys(viewers) as Array<keyof typeof viewers>)(
      "%s",
      (viewer) => {
        expect(
          allowed(eventDecisions(states[state], viewers[viewer], NOW))
        ).toEqual([...expected[viewer]].sort());
      }
    );
  }
);
