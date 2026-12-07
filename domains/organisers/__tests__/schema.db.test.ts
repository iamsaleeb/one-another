// What the database itself guarantees about Organisers, whatever the app does:
// an Event or Series can only be hosted by an Organiser of its own Church, and
// an Organiser with Events can't simply be deleted (see ADR 0003).
import { prisma } from "@/lib/db";
import {
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
} from "@/test/db/factories";

beforeEach(async () => {
  await makeChurch("ch-1");
  await makeChurch("ch-2");
  await makeOrganiser("org-1", "ch-1");
});

describe("an Organiser belongs to its Event's own Church", () => {
  it("hosts an Event of its Church", async () => {
    await makeEvent({ id: "ev-1", churchId: "ch-1", organiserId: "org-1" });
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: "ev-1" },
      select: { organiserId: true },
    });
    expect(event.organiserId).toBe("org-1");
  });

  it("refuses to host an Event of another Church", async () => {
    await expect(
      makeEvent({ id: "ev-1", churchId: "ch-2", organiserId: "org-1" })
    ).rejects.toThrow();
  });

  it("refuses to host a Series of another Church", async () => {
    await expect(makeSeries("se-1", "ch-2", "org-1")).rejects.toThrow();
  });

  it("lets the Church host directly", async () => {
    await makeEvent({ id: "ev-1", churchId: "ch-2" });
    await makeSeries("se-1", "ch-2");
  });

  it("refuses an Event moved to another Church while keeping its Organiser", async () => {
    await makeEvent({ id: "ev-1", churchId: "ch-1", organiserId: "org-1" });
    await expect(
      prisma.event.update({ where: { id: "ev-1" }, data: { churchId: "ch-2" } })
    ).rejects.toThrow();
  });
});

describe("deleting an Organiser", () => {
  it("is refused while it still hosts an Event", async () => {
    await makeEvent({ id: "ev-1", churchId: "ch-1", organiserId: "org-1" });
    await expect(
      prisma.organiser.delete({ where: { id: "org-1" } })
    ).rejects.toThrow();
  });

  it("is refused while it still hosts a Series", async () => {
    await makeSeries("se-1", "ch-1", "org-1");
    await expect(
      prisma.organiser.delete({ where: { id: "org-1" } })
    ).rejects.toThrow();
  });
});

it("keeps Organiser names unique within a Church, not across Churches", async () => {
  await expect(
    prisma.organiser.create({
      data: { churchId: "ch-1", name: "Organiser org-1", description: "" },
    })
  ).rejects.toThrow();
  await prisma.organiser.create({
    data: { churchId: "ch-2", name: "Organiser org-1", description: "" },
  });
});
