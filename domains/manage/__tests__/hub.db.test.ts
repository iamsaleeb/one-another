jest.mock("server-only", () => ({}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { getManageHub } from "../hub";

// Against real Postgres: Prisma renders some CASL `where`s differently from
// the in-memory fake (a nested `{ OR: [] }` once hid a member's Organisers).

const DAY = 24 * 60 * 60 * 1000;
const at = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY);

beforeEach(async () => {
  await makeUser("member");
  await makeChurch("c1");
  await makeOrganiser("o1", "c1");
  await makeOrganiser("o2", "c1");
  await prisma.grant.create({
    data: {
      userId: "member",
      organiserId: "o1",
      role: "ORGANISER_TEAM",
    },
  });
  await makeSeries("s1", "c1", "o1");
  const published = { isDraft: false };
  await makeEvent({
    id: "soon",
    churchId: "c1",
    ...published,
    datetime: at(1),
    endDatetime: at(2),
  });
  await makeEvent({
    id: "past",
    churchId: "c1",
    ...published,
    datetime: at(-2),
    endDatetime: at(-1),
  });
  await makeEvent({ id: "draft", churchId: "c1", isDraft: true });
});

describe("Manage hub counts", () => {
  it("count a Church admin's Organisers, and only Events still editable", async () => {
    const { ability } = as("admin", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    expect(await getManageHub("admin", ability)).toEqual({
      churches: 1,
      organisers: 2,
      // "soon" and "draft"; "past" has happened. Plus the Series.
      eventsAndSeries: 3,
      reports: null,
    });
  });

  it("count the Organiser a member with no Organiser rule belongs to", async () => {
    const { ability } = as("member", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
    });
    expect(await getManageHub("member", ability)).toEqual({
      churches: 0,
      organisers: 1,
      eventsAndSeries: 0,
      reports: null,
    });
  });

  it("count a Series helper's published sessions, never a draft one", async () => {
    await makeEvent({
      id: "session",
      churchId: "c1",
      organiserId: "o1",
      seriesId: "s1",
      isDraft: false,
      datetime: at(1),
      endDatetime: at(2),
    });
    await makeEvent({
      id: "draft-session",
      churchId: "c1",
      organiserId: "o1",
      seriesId: "s1",
      isDraft: true,
    });
    const helper = as("member", {
      series: [{ seriesId: "s1", role: "SERIES_HELPER" }],
    });
    // The Series and its published session.
    expect((await getManageHub("member", helper.ability)).eventsAndSeries).toBe(
      2
    );
    const editor = as("member", {
      series: [{ seriesId: "s1", role: "SERIES_EDITOR" }],
    });
    // An editor sees the draft session too.
    expect((await getManageHub("member", editor.ability)).eventsAndSeries).toBe(
      3
    );
  });
});
