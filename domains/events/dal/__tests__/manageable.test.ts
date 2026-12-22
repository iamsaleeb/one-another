jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  const DAY = 24 * 60 * 60 * 1000;
  const soon = new Date(Date.now() + DAY);
  const ago = new Date(Date.now() - DAY);
  const upcoming = { isDraft: false, datetime: soon };
  return {
    prisma: {
      event: fakeTable([
        { id: "e1", churchId: "c1", seriesId: null, ...upcoming },
        { id: "e2", churchId: "c1", seriesId: "s1", ...upcoming },
        { id: "e3", churchId: "c2", seriesId: "s3", ...upcoming },
        // A session of s1 not yet published: only its editors see it.
        {
          id: "s1-draft",
          churchId: "c1",
          seriesId: "s1",
          isDraft: true,
          datetime: soon,
        },
        // Happened: read-only, so never listed.
        {
          id: "past",
          churchId: "c1",
          seriesId: null,
          isDraft: false,
          datetime: ago,
        },
        // A draft without a date yet: still editable.
        {
          id: "draft",
          churchId: "c2",
          seriesId: null,
          isDraft: true,
          datetime: null,
        },
      ]),
    },
  };
});
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { countManageableEvents, getManageableEventsPaged } from "../manageable";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, platformAdmin, signInAs } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe("Events the user works on", () => {
  it("Church manager manages every Event in their Church", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual([
      "e1",
      "e2",
      "s1-draft",
    ]);
  });

  it("Series helper sees published sessions, never a draft", async () => {
    const ability = buildAbility(
      grants({ series: [{ seriesId: "s1", role: "SERIES_HELPER" }] })
    );
    signInAs(
      "u1",
      grants({ series: [{ seriesId: "s1", role: "SERIES_HELPER" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual(["e2"]);
    expect(await countManageableEvents(ability)).toBe(1);
  });

  it("Series editor sees the draft session too", async () => {
    signInAs(
      "u1",
      grants({ series: [{ seriesId: "s1", role: "SERIES_EDITOR" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual([
      "e2",
      "s1-draft",
    ]);
  });

  it("Series manager sees their Series' sessions only", async () => {
    signInAs(
      "u1",
      grants({ series: [{ seriesId: "s3", role: "SERIES_MANAGER" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual(["e3"]);
  });

  it("Event editor sees just that Event", async () => {
    signInAs(
      "u1",
      grants({ event: [{ eventId: "e2", role: "EVENT_EDITOR" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual(["e2"]);
  });

  it("Event helper sees just that Event", async () => {
    signInAs(
      "u1",
      grants({ event: [{ eventId: "e1", role: "EVENT_HELPER" }] })
    );
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual(["e1"]);
  });

  it("the Church team manages nothing they have no Creator Grant on", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] })
    );
    expect((await getManageableEventsPaged(null)).items).toEqual([]);
  });

  it("platform admin manages everything that has not happened", async () => {
    signInAs("u1", platformAdmin());
    // "past" has happened, so it is read-only; the dateless draft stays.
    expect(ids((await getManageableEventsPaged(null)).items)).toEqual([
      "draft",
      "e1",
      "e2",
      "e3",
      "s1-draft",
    ]);
  });
});

describe("countManageableEvents", () => {
  it("counts exactly what the list shows", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    // e1, e2 and the draft session, which an Admin may edit.
    expect(await countManageableEvents(ability)).toBe(3);
  });
});

describe("pagination", () => {
  const event = (n: number) => ({
    id: `p${n}`,
    churchId: "c1",
    seriesId: null,
  });

  it("returns a page of 10 and a cursor when more rows exist", async () => {
    signInAs("u1", platformAdmin());
    const rows = Array.from({ length: 11 }, (_, i) => event(i));
    (prisma.event.findMany as jest.Mock).mockResolvedValueOnce(rows);

    const page = await getManageableEventsPaged(null);

    expect(page.items).toHaveLength(10);
    expect(page.nextCursor).toBe("p9");
  });

  it("continues from the cursor and ends when no rows remain", async () => {
    signInAs("u1", platformAdmin());
    (prisma.event.findMany as jest.Mock).mockResolvedValueOnce([event(10)]);

    const page = await getManageableEventsPaged("p9");

    expect(prisma.event.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: "p9" }, skip: 1, take: 11 })
    );
    expect(page).toEqual({ items: [event(10)], nextCursor: null });
  });
});
