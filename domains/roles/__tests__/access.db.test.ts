jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { revalidatePath, updateTag } from "next/cache";
import { ResourceType, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import { askingKey } from "@/domains/access-requests/lib/asking-key";
import { fanOut } from "@/domains/notifications/fan-out";
import type { Transport } from "@/domains/notifications/transport";
import { definitionOf } from "@/domains/notifications/registry";
import {
  cancelAccessRequest,
  grant,
  grantCreator,
  removeGrant,
  requestAccess,
  reviewAccessRequest,
  revokeAccess,
} from "../access";
import {
  ROLES,
  grantKey,
  resourceColumn,
  type AccessResource,
} from "../lib/roles";

const C1 = { type: "CHURCH", id: "c1" } as const satisfies AccessResource;
const S1 = { type: "SERIES", id: "s1" } as const satisfies AccessResource;
const E1 = { type: "EVENT", id: "e1" } as const satisfies AccessResource;

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

const requestOf = (requesterId: string) =>
  prisma.accessRequest.findFirstOrThrow({ where: { requesterId } });

const eventRole = (userId: string, eventId = "e1") =>
  prisma.grant
    .findUnique({ where: { userId_eventId: { userId, eventId } } })
    .then((r) => r?.role ?? null);

const seriesRole = (userId: string, seriesId = "s1") =>
  prisma.grant
    .findUnique({ where: { userId_seriesId: { userId, seriesId } } })
    .then((r) => r?.role ?? null);

const churchRole = (userId: string, churchId = "c1") =>
  prisma.grant
    .findUnique({ where: { userId_churchId: { userId, churchId } } })
    .then((r) => r?.role ?? null);

// u1 asks for Helper access; returns the request's id.
async function pendingRequest(resource: AccessResource = E1) {
  expect(await requestAccess(resource, "I can help", as("u1"))).toEqual({});
  return (await requestOf("u1")).id;
}

// c1 ── s1 ── e2      c1 ── e1      c2
beforeEach(async () => {
  jest.clearAllMocks();
  await Promise.all(["admin", "u1", "u2"].map((id) => makeUser(id)));
  await makeChurch("c1");
  await makeChurch("c2");
  await makeSeries("s1", "c1");
  await makeEvent({ id: "e1", churchId: "c1" });
  await makeEvent({ id: "e2", churchId: "c1", seriesId: "s1" });
  await prisma.grant.create({
    data: { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
  });
});

describe("requestAccess", () => {
  it("is approved with the resource's lowest role by default", async () => {
    for (const [resource, role] of [
      [E1, "EVENT_HELPER"],
      [S1, "SERIES_HELPER"],
      [C1, "CHURCH_TEAM"],
    ] as const) {
      expect(await requestAccess(resource, undefined, as("u2"))).toEqual({});
      const request = await prisma.accessRequest.findFirstOrThrow({
        where: { requesterId: "u2", resourceType: resource.type },
      });
      expect(request.status).toBe("PENDING");
      expect(
        await reviewAccessRequest(request.id, "APPROVED", admin())
      ).toEqual({});
      expect(
        await prisma.grant.findUniqueOrThrow({
          where: grantKey(resource, "u2"),
        })
      ).toMatchObject({ role });
    }
  });

  it("refuses a guest", async () => {
    expect(await requestAccess(E1, undefined, as(null))).toEqual({
      error: "You must be signed in.",
    });
    expect(await prisma.accessRequest.count()).toBe(0);
  });

  it("refuses a missing resource", async () => {
    expect(
      await requestAccess({ type: "EVENT", id: "nope" }, undefined, as("u1"))
    ).toEqual({ error: "Resource not found." });
  });

  it("refuses someone whose Grants already cover it, cascade included", async () => {
    const manager = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    expect(await requestAccess(E1, undefined, manager)).toEqual({
      error: "You already have access to this resource.",
    });
    expect(await requestAccess(S1, undefined, manager)).toEqual({
      error: "You already have access to this resource.",
    });
  });

  it("refuses an Event that no longer takes Helpers", async () => {
    const DAY = 24 * 60 * 60 * 1000;
    await makeEvent({
      id: "happened",
      churchId: "c1",
      isDraft: false,
      datetime: new Date(Date.now() - DAY),
    });
    await makeEvent({
      id: "cancelled",
      churchId: "c1",
      isDraft: false,
      datetime: new Date(Date.now() + DAY),
      cancelledAt: new Date(),
    });
    for (const id of ["happened", "cancelled"])
      expect(
        await requestAccess({ type: "EVENT", id }, undefined, as("u1"))
      ).toEqual({ error: "This Event no longer takes helpers." });
    expect(await prisma.accessRequest.count()).toBe(0);
  });

  it("treats a draft as missing, naming nothing", async () => {
    await makeEvent({ id: "draft", churchId: "c1", isDraft: true });
    expect(
      await requestAccess({ type: "EVENT", id: "draft" }, undefined, as("u1"))
    ).toEqual({ error: "Resource not found." });
    expect(await prisma.accessRequest.count()).toBe(0);
    expect(await prisma.notificationTrigger.count()).toBe(0);
  });

  it("refuses asking anew while approved, keeping the role it gave", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());
    // The role went some other way; the approval still records it.
    await prisma.grant.deleteMany({ where: { userId: "u1" } });

    expect(await requestAccess(E1, undefined, as("u1"))).toEqual({
      error: "You already have access to this resource.",
    });
    expect(await requestOf("u1")).toMatchObject({
      status: "APPROVED",
      grantedRole: "EVENT_HELPER",
    });
  });

  it("refuses a second pending request", async () => {
    await pendingRequest();
    expect(await requestAccess(E1, undefined, as("u1"))).toEqual({
      error: "You already have a pending request.",
    });
  });

  it("asks again on the same request after a denial", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "DENIED", admin());

    expect(await requestAccess(E1, "Please", as("u1"))).toEqual({});
    expect(await prisma.accessRequest.count()).toBe(1);
    expect(await requestOf("u1")).toMatchObject({
      id,
      status: "PENDING",
      message: "Please",
      reviewedBy: null,
    });
  });
});

describe("reviewAccessRequest", () => {
  it("approving gives the Grant and records the reviewer", async () => {
    const id = await pendingRequest();

    expect(await reviewAccessRequest(id, "APPROVED", admin())).toEqual({});

    expect(await eventRole("u1")).toBe("EVENT_HELPER");
    expect(await requestOf("u1")).toMatchObject({
      status: "APPROVED",
      reviewedBy: "admin",
      grantedRole: "EVENT_HELPER",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/events/e1/helpers");
    expect(updateTag).toHaveBeenCalledWith("access-requests-pending-EVENT-e1");
    expect(updateTag).toHaveBeenCalledWith(`access-request-${id}`);
  });

  it("approving gives the role the reviewer picks", async () => {
    const id = await pendingRequest();

    expect(
      await reviewAccessRequest(id, "APPROVED", {
        ...admin(),
        role: "EVENT_MANAGER",
      })
    ).toEqual({});

    expect(await eventRole("u1")).toBe("EVENT_MANAGER");
    expect((await requestOf("u1")).grantedRole).toBe("EVENT_MANAGER");
  });

  it("refuses a role from another kind of resource", async () => {
    const id = await pendingRequest();

    expect(
      await reviewAccessRequest(id, "APPROVED", {
        ...admin(),
        role: "CHURCH_ADMIN",
      })
    ).toEqual({ error: "Invalid role." });
    expect((await requestOf("u1")).status).toBe("PENDING");
    expect(await churchRole("u1")).toBeNull();
  });

  it("denying gives nothing", async () => {
    const id = await pendingRequest();

    expect(await reviewAccessRequest(id, "DENIED", admin())).toEqual({});

    expect(await eventRole("u1")).toBeNull();
    expect((await requestOf("u1")).status).toBe("DENIED");
  });

  it("refuses someone who may not manage the Helpers", async () => {
    const id = await pendingRequest(C1);
    const team = as("u2", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });

    expect(await reviewAccessRequest(id, "APPROVED", team)).toEqual({
      error: "Unauthorised.",
    });
    expect((await requestOf("u1")).status).toBe("PENDING");
    expect(await churchRole("u1")).toBeNull();
  });

  it("lets a Series manager review its Series' requests", async () => {
    const id = await pendingRequest(S1);
    const seriesManager = as("u2", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });

    expect(await reviewAccessRequest(id, "APPROVED", seriesManager)).toEqual(
      {}
    );
    expect(await seriesRole("u1")).toBe("SERIES_HELPER");
  });

  it("lets a Series manager review its sessions' requests", async () => {
    const id = await pendingRequest({ type: "EVENT", id: "e2" });
    const seriesManager = as("u2", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    expect(await reviewAccessRequest(id, "DENIED", seriesManager)).toEqual({});
  });

  it("refuses the requester reviewing their own request", async () => {
    const id = await pendingRequest();
    const self = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });

    expect(await reviewAccessRequest(id, "APPROVED", self)).toEqual({
      error: "Unauthorised.",
    });
  });

  it("never lowers a role the requester gained while pending", async () => {
    const id = await pendingRequest(C1);
    await grant(C1, "u1", "CHURCH_ADMIN", admin());

    expect(await reviewAccessRequest(id, "APPROVED", admin())).toEqual({});

    expect(await churchRole("u1")).toBe("CHURCH_ADMIN");
    expect((await requestOf("u1")).status).toBe("APPROVED");
  });

  it("gives the role even when a Grant from above covers it, so it outlasts that Grant", async () => {
    const id = await pendingRequest(E1);
    await grant(C1, "u1", "CHURCH_ADMIN", admin());

    expect(await reviewAccessRequest(id, "APPROVED", admin())).toEqual({});

    expect(await eventRole("u1")).toBe("EVENT_HELPER");
  });

  it("of two concurrent reviews, exactly one wins", async () => {
    const id = await pendingRequest();

    const results = await Promise.all([
      reviewAccessRequest(id, "APPROVED", admin()),
      reviewAccessRequest(id, "DENIED", admin()),
    ]);

    const failures = results.filter((r) => "error" in r);
    expect(failures).toHaveLength(1);
    const { status } = await requestOf("u1");
    expect(await eventRole("u1")).toBe(
      status === "APPROVED" ? "EVENT_HELPER" : null
    );
  });

  it("refuses a request that is no longer pending", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "DENIED", admin());

    expect(await reviewAccessRequest(id, "APPROVED", admin())).toEqual({
      error: "Request is no longer pending.",
    });
    expect(await eventRole("u1")).toBeNull();
  });
});

describe("revokeAccess", () => {
  async function helper() {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());
    return id;
  }

  it("takes back the Grant the request gave", async () => {
    const id = await helper();

    expect(await revokeAccess(id, admin())).toEqual({});

    expect(await eventRole("u1")).toBeNull();
    expect((await requestOf("u1")).status).toBe("REVOKED");
  });

  it("keeps a role the Helper was promoted to since", async () => {
    const id = await helper();
    await grant(E1, "u1", "EVENT_MANAGER", admin());

    expect(await revokeAccess(id, admin())).toEqual({});

    expect(await eventRole("u1")).toBe("EVENT_MANAGER");
    expect((await requestOf("u1")).status).toBe("REVOKED");
  });

  it("keeps a role the request did not give", async () => {
    // Given directly while the request was pending, so approving gave nothing.
    const id = await pendingRequest(C1);
    await grant(C1, "u1", "CHURCH_TEAM", admin());
    await reviewAccessRequest(id, "APPROVED", admin());
    expect((await requestOf("u1")).grantedRole).toBeNull();

    expect(await revokeAccess(id, admin())).toEqual({});

    expect(await churchRole("u1")).toBe("CHURCH_TEAM");
    expect((await requestOf("u1")).status).toBe("REVOKED");
  });

  it("takes back the Grant again after asking anew", async () => {
    const id = await helper();
    await revokeAccess(id, admin());
    await requestAccess(E1, undefined, as("u1"));
    await reviewAccessRequest(id, "APPROVED", admin());

    expect(await revokeAccess(id, admin())).toEqual({});
    expect(await eventRole("u1")).toBeNull();
  });

  it("refuses a request that is not approved", async () => {
    const id = await pendingRequest();
    expect(await revokeAccess(id, admin())).toEqual({
      error: "Access is not currently approved.",
    });
  });

  it("refuses someone who may not manage the Helpers", async () => {
    const id = await helper();
    expect(await revokeAccess(id, as("u2"))).toEqual({
      error: "Unauthorised.",
    });
    expect(await eventRole("u1")).toBe("EVENT_HELPER");
  });
});

describe("cancelAccessRequest", () => {
  it("lets the requester withdraw a pending request", async () => {
    const id = await pendingRequest();

    expect(await cancelAccessRequest(id, as("u1"))).toEqual({});
    expect((await requestOf("u1")).status).toBe("CANCELLED");
  });

  it("refuses anyone else", async () => {
    const id = await pendingRequest();

    expect(await cancelAccessRequest(id, admin())).toEqual({
      error: "Unauthorised.",
    });
    expect((await requestOf("u1")).status).toBe("PENDING");
  });

  it("refuses a request that is no longer pending", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());

    expect(await cancelAccessRequest(id, as("u1"))).toEqual({
      error: "Request is not pending.",
    });
  });
});

describe("grant", () => {
  it("raises a lower role", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());

    expect(await grant(C1, "u1", "CHURCH_ADMIN", admin())).toEqual({
      granted: true,
    });
    expect(await churchRole("u1")).toBe("CHURCH_ADMIN");
  });

  it("never lowers a higher role", async () => {
    expect(await grant(C1, "admin", "CHURCH_ADMIN", admin())).toEqual({
      granted: false,
    });
    expect(await churchRole("admin")).toBe("CHURCH_ADMIN");
  });

  it("refuses someone who may not manage the resource's Helpers", async () => {
    const team = as("u2", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    expect(await grant(C1, "u1", "CHURCH_TEAM", team)).toEqual({
      error: "Unauthorised.",
    });
    expect(await churchRole("u1")).toBeNull();
  });

  it("refuses a role from another kind of resource", async () => {
    expect(await grant(C1, "u1", "EVENT_EDITOR", admin())).toEqual({
      error: "Invalid role.",
    });
  });

  it("reports a missing user instead of failing", async () => {
    expect(await grant(C1, "ghost", "CHURCH_ADMIN", admin())).toEqual({
      error: "User not found.",
    });
  });
});

describe("removeGrant", () => {
  it("removes the Grant and revokes the request that gave it", async () => {
    const id = await pendingRequest(C1);
    await reviewAccessRequest(id, "APPROVED", admin());

    expect(await removeGrant(C1, "u1", admin())).toEqual({});

    expect(await churchRole("u1")).toBeNull();
    expect(await requestOf("u1")).toMatchObject({
      status: "REVOKED",
      reviewedBy: "admin",
    });
  });

  it("removes a Grant no request gave", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());

    expect(await removeGrant(C1, "u1", admin())).toEqual({});
    expect(await churchRole("u1")).toBeNull();
  });

  it("does not remove a Church admin", async () => {
    await grant(C1, "u1", "CHURCH_ADMIN", admin());
    expect(await removeGrant(C1, "u1", admin())).toEqual({
      error: "Cannot remove a church admin.",
    });
    expect(await churchRole("u1")).toBe("CHURCH_ADMIN");
  });

  it("does not let someone remove themselves", async () => {
    await grant(E1, "u1", "EVENT_MANAGER", admin());
    const { ability } = as("u1", {
      event: [{ eventId: "e1", role: "EVENT_MANAGER" }],
    });
    expect(await removeGrant(E1, "u1", { ability, userId: "u1" })).toEqual({
      error: "You can't remove yourself.",
    });
    expect(await eventRole("u1")).toBe("EVENT_MANAGER");
  });

  it("refuses someone who may not manage the resource's Helpers", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());
    expect(await removeGrant(C1, "u1", as("u2"))).toEqual({
      error: "Unauthorised.",
    });
    expect(await churchRole("u1")).toBe("CHURCH_TEAM");
  });
});

describe("grantCreator", () => {
  const CHURCH_HOME = { churchId: "c1", organiserId: null };
  const O1_HOME = { churchId: "c1", organiserId: "o1" };

  it("makes someone on the Team Manager of the Event they created", async () => {
    const { ability } = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    await grantCreator(prisma, ability, "u1", E1, CHURCH_HOME);
    expect(await eventRole("u1")).toBe("EVENT_MANAGER");
  });

  it("makes someone on the Team Manager of the Series they created", async () => {
    const { ability } = as("u1", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
    });
    await grantCreator(prisma, ability, "u1", S1, O1_HOME);
    expect(await seriesRole("u1")).toBe("SERIES_MANAGER");
  });

  it("gives a Series Manager nothing for a session, which they already run", async () => {
    const { ability } = as("u1", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    await grantCreator(
      prisma,
      ability,
      "u1",
      { type: "EVENT", id: "e2" },
      { ...CHURCH_HOME, seriesId: "s1" }
    );
    expect(await prisma.grant.count({ where: { userId: "u1" } })).toBe(0);
  });

  it("gives nothing to an Admin, who runs everything there already", async () => {
    const churchAdmin = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    }).ability;
    const organiserAdmin = as("u1", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
    }).ability;
    for (const [ability, home] of [
      [churchAdmin, CHURCH_HOME],
      [organiserAdmin, O1_HOME],
    ] as const) {
      await grantCreator(prisma, ability, "u1", E1, home);
      await grantCreator(prisma, ability, "u1", S1, home);
    }
    expect(await prisma.grant.count({ where: { userId: "u1" } })).toBe(0);
  });
});

describe("Grant rows", () => {
  const NO_IDS = {
    churchId: null,
    organiserId: null,
    seriesId: null,
    eventId: null,
  };
  const give = (data: Omit<Prisma.GrantUncheckedCreateInput, "userId">) =>
    prisma.grant.create({ data: { userId: "u1", ...data } });

  // Nothing in the database stops a role landing on the wrong kind of
  // resource, so every way of giving one must.
  it("gives each role on its own kind of resource only", async () => {
    await makeOrganiser("o1", "c1");
    const resources: AccessResource[] = [
      C1,
      { type: "ORGANISER", id: "o1" },
      S1,
      E1,
    ];
    for (const on of resources)
      for (const type of Object.values(ResourceType))
        for (const role of ROLES[type]) {
          expect(await grant(on, "u1", role, admin())).toEqual(
            type === on.type ? { granted: true } : { error: "Invalid role." }
          );
          const given = await prisma.grant.findMany({
            where: { userId: "u1" },
          });
          expect(given).toEqual(
            type === on.type
              ? [
                  expect.objectContaining({
                    ...NO_IDS,
                    ...resourceColumn(on),
                    role,
                  }),
                ]
              : []
          );
          await prisma.grant.deleteMany({ where: { userId: "u1" } });
        }
  });

  it("holds one role per user on each resource", async () => {
    await give({ role: "EVENT_EDITOR", eventId: "e1" });
    await expect(
      give({ role: "EVENT_MANAGER", eventId: "e1" })
    ).rejects.toThrow("Unique constraint");
    await give({ role: "EVENT_EDITOR", eventId: "e2" });
  });

  it("loses a Grant with its resource, but not with whoever gave it", async () => {
    await give({ role: "EVENT_EDITOR", eventId: "e1", assignedBy: "u2" });
    await prisma.user.delete({ where: { id: "u2" } });
    expect(
      await prisma.grant.findFirstOrThrow({ where: { userId: "u1" } })
    ).toMatchObject({ role: "EVENT_EDITOR", assignedBy: null });

    await prisma.event.delete({ where: { id: "e1" } });
    expect(await prisma.grant.count({ where: { userId: "u1" } })).toBe(0);
  });
});

describe("an Access request belongs to its resource", () => {
  it("is deleted with it", async () => {
    await pendingRequest(E1);
    await prisma.event.delete({ where: { id: "e1" } });
    expect(await prisma.accessRequest.count()).toBe(0);
  });
});

describe("Access request notifications", () => {
  // The current asking of u1's request.
  const asking = async () => askingKey(await requestOf("u1"));
  const received = (key: string) => triggerOf("ROLE_REQUEST_RECEIVED", key);
  const outcome = (key: string) => triggerOf("ROLE_REQUEST_OUTCOME", key);

  it("records that a request was made", async () => {
    const id = await pendingRequest();

    expect(await received(await asking())).toMatchObject({
      data: { requestId: id, requesterId: "u1", resource: E1 },
      actorId: "u1",
      firedAt: null,
      withdrawnAt: null,
    });
  });

  it("withdraws the news once the request is withdrawn", async () => {
    const id = await pendingRequest();
    const key = await asking();
    await cancelAccessRequest(id, as("u1"));

    expect(await received(key)).toMatchObject({
      withdrawnAt: expect.any(Date),
    });
  });

  it("records the decision for the requester, and reviewers stop hearing", async () => {
    const id = await pendingRequest();
    const key = await asking();
    await reviewAccessRequest(id, "APPROVED", admin());

    expect(await received(key)).toMatchObject({
      withdrawnAt: expect.any(Date),
    });
    expect(await outcome(key)).toMatchObject({
      data: {
        requesterId: "u1",
        resource: E1,
        decision: "APPROVED",
        role: "EVENT_HELPER",
      },
      actorId: "admin",
      withdrawnAt: null,
    });
  });

  it("makes a declined request asked anew a new occurrence", async () => {
    const id = await pendingRequest();
    const first = await asking();
    await reviewAccessRequest(id, "DENIED", admin());
    expect(await outcome(first)).toMatchObject({
      data: { decision: "DENIED" },
    });

    await requestAccess(E1, "Please", as("u1"));

    const second = await asking();
    expect(second).not.toBe(first);
    expect(await received(second)).toMatchObject({ withdrawnAt: null });
  });
});

describe("the nudge for a request still waiting", () => {
  const TWO_DAYS = 48 * 3_600_000;
  const TYPE = "NUDGE_REQUESTS_WAITING";
  const transport: Transport = {
    sendTrigger: async () => {},
    sendPush: async () => {},
  };
  const nudge = (id: string) => triggerOf(TYPE, `request-waiting:${id}`);

  // Fans out the nudge as if its time had come, unless it was withdrawn.
  async function fire(id: string) {
    const t = await nudge(id);
    if (!t || t.withdrawnAt) return;
    await fanOut(
      {
        triggerId: t.id,
        generation: t.generation,
        fireAt: t.fireAt.toISOString(),
      },
      transport,
      t.fireAt
    );
  }

  const nudged = async () =>
    (await prisma.notification.findMany({ where: { type: TYPE } })).map(
      (n) => n.userId
    );

  it("a request still waiting after two days nudges its reviewers", async () => {
    const id = await pendingRequest();
    const { updatedAt } = await requestOf("u1");

    const t = await nudge(id);
    expect(t).toMatchObject({ data: { requestId: id }, actorId: "u1" });
    expect(t?.fireAt.getTime()).toBe(updatedAt.getTime() + TWO_DAYS);

    await fire(id);
    expect(await nudged()).toEqual(["admin"]);
  });

  it("a reviewed or cancelled request doesn't", async () => {
    const id = await pendingRequest();
    await cancelAccessRequest(id, as("u1"));
    expect(await nudge(id)).toMatchObject({ withdrawnAt: expect.any(Date) });

    expect(await requestAccess(S1, undefined, as("u2"))).toEqual({});
    const other = (await requestOf("u2")).id;
    await reviewAccessRequest(other, "DENIED", admin());
    expect(await nudge(other)).toMatchObject({
      withdrawnAt: expect.any(Date),
    });

    await fire(id);
    await fire(other);
    expect(await nudged()).toEqual([]);
  });

  it("asking again starts another two days", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "DENIED", admin());
    await requestAccess(E1, "Please", as("u1"));
    const { updatedAt } = await requestOf("u1");

    const t = await nudge(id);
    expect(t).toMatchObject({ withdrawnAt: null });
    expect(t?.fireAt.getTime()).toBe(updatedAt.getTime() + TWO_DAYS);
  });

  it.each(ROLES.EVENT)(
    "a request answered by granting %s directly nudges nobody",
    async (role) => {
      const id = await pendingRequest();
      expect(await grant(E1, "u1", role, admin())).toEqual({ granted: true });

      await fire(id);
      expect(await nudged()).toEqual([]);
    }
  );

  // Withdrawal is what usually stops it; this is the guard behind that.
  it("a request no longer pending has no recipients", async () => {
    const id = await pendingRequest();
    const recipients = () =>
      definitionOf(TYPE).recipients(prisma, {
        key: `request-waiting:${id}`,
        data: { requestId: id },
        fireAt: new Date(),
      });
    expect(await recipients()).toEqual(["admin"]);

    await prisma.accessRequest.update({
      where: { id },
      data: { status: "DENIED" },
    });
    expect(await recipients()).toEqual([]);
  });

  it.each([
    ["past", { datetime: new Date(Date.now() - 3_600_000) }],
    ["cancelled", { cancelledAt: new Date() }],
  ])("a request on a %s Event doesn't", async (_, change) => {
    const id = await pendingRequest();
    await prisma.event.update({ where: { id: "e1" }, data: change });

    expect(await nudge(id)).toMatchObject({ withdrawnAt: null });
    await fire(id);
    expect(await nudged()).toEqual([]);
  });
});

describe("role notifications", () => {
  const KEY = "grant:u1:CHURCH:c1";
  const granted = (key = KEY) => triggerOf("ROLE_GRANTED", key);
  const removed = (key = KEY) => triggerOf("ROLE_REMOVED", key);
  const pending = { firedAt: null, withdrawnAt: null };

  it("a direct grant tells the person", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());

    expect(await granted()).toMatchObject({
      data: { userId: "u1", resource: C1, role: "CHURCH_TEAM" },
      actorId: "admin",
      ...pending,
    });
  });

  it("says nothing when a grant changes nothing", async () => {
    await grant(C1, "admin", "CHURCH_TEAM", admin());
    expect(await prisma.notificationTrigger.count()).toBe(0);
  });

  it("approving a request sends only the outcome", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());

    const triggers = await prisma.notificationTrigger.findMany({
      where: { withdrawnAt: null },
      select: { type: true },
    });
    expect(triggers).toEqual([{ type: "ROLE_REQUEST_OUTCOME" }]);
  });

  it("creating an Event doesn't announce its Creator Grant", async () => {
    const { ability } = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    await grantCreator(prisma, ability, "u1", E1, {
      churchId: "c1",
      organiserId: null,
    });

    expect(await eventRole("u1")).toBe("EVENT_MANAGER");
    expect(await prisma.notificationTrigger.count()).toBe(0);
  });

  it("removing a role tells the person", async () => {
    await prisma.grant.create({
      data: { userId: "u1", churchId: "c1", role: "CHURCH_TEAM" },
    });
    await removeGrant(C1, "u1", admin());

    expect(await removed()).toMatchObject({
      data: { userId: "u1", resource: C1, role: "CHURCH_TEAM" },
      actorId: "admin",
      ...pending,
    });
  });

  it("says nothing when there was no role to remove", async () => {
    await removeGrant(C1, "u1", admin());
    expect(await prisma.notificationTrigger.count()).toBe(0);
  });

  it("grant then remove before it sends: only removed", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());
    await removeGrant(C1, "u1", admin());

    expect(await granted()).toMatchObject({ withdrawnAt: expect.any(Date) });
    expect(await removed()).toMatchObject(pending);
  });

  it("remove then grant before it sends: only granted", async () => {
    await grant(C1, "u1", "CHURCH_TEAM", admin());
    await removeGrant(C1, "u1", admin());
    await grant(C1, "u1", "CHURCH_TEAM", admin());

    expect(await removed()).toMatchObject({ withdrawnAt: expect.any(Date) });
    expect(await granted()).toMatchObject(pending);
  });

  it("revoking access tells the person, once", async () => {
    const key = "grant:u1:EVENT:e1";
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());
    await revokeAccess(id, admin());

    expect(await removed(key)).toMatchObject({
      data: { userId: "u1", resource: E1, role: "EVENT_HELPER" },
      actorId: "admin",
      generation: 0,
      ...pending,
    });
    expect(
      await prisma.notificationTrigger.count({
        where: { type: "ROLE_REMOVED" },
      })
    ).toBe(1);
  });

  it("revoking a request whose role was since raised says nothing", async () => {
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());
    await grant(E1, "u1", "EVENT_MANAGER", admin());
    await revokeAccess(id, admin());

    expect(await removed("grant:u1:EVENT:e1")).toBeNull();
  });

  it("an approval overtakes a removal not yet sent", async () => {
    const key = "grant:u1:EVENT:e1";
    await grant(E1, "u1", "EVENT_HELPER", admin());
    await removeGrant(E1, "u1", admin());
    const id = await pendingRequest();
    await reviewAccessRequest(id, "APPROVED", admin());

    expect(await removed(key)).toMatchObject({
      withdrawnAt: expect.any(Date),
    });
  });
});

describe("Helpers on an Organiser", () => {
  const O1: AccessResource = { type: "ORGANISER", id: "o1" };
  const organiserRole = (userId: string) =>
    prisma.grant
      .findUnique({
        where: { userId_organiserId: { userId, organiserId: "o1" } },
      })
      .then((r) => r?.role ?? null);
  const organiserManager = () =>
    as("u2", { organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }] });

  beforeEach(async () => {
    await makeOrganiser("o1", "c1");
    await prisma.grant.create({
      data: { userId: "u2", organiserId: "o1", role: "ORGANISER_ADMIN" },
    });
  });

  it("asks to create Events under it", async () => {
    await pendingRequest(O1);
    expect(await requestOf("u1")).toEqual(
      expect.objectContaining({
        resourceType: "ORGANISER",
        organiserId: "o1",
      })
    );
  });

  it("is approved by its manager, and revoked again", async () => {
    const id = await pendingRequest(O1);
    expect(
      await reviewAccessRequest(id, "APPROVED", organiserManager())
    ).toEqual({});
    expect(await organiserRole("u1")).toBe("ORGANISER_TEAM");

    expect(await revokeAccess(id, organiserManager())).toEqual({});
    expect(await organiserRole("u1")).toBeNull();
  });

  it("is approved by the Church's admin", async () => {
    const id = await pendingRequest(O1);
    expect(await reviewAccessRequest(id, "APPROVED", admin())).toEqual({});
    expect(await organiserRole("u1")).toBe("ORGANISER_TEAM");
  });

  it("can't be reviewed by its team", async () => {
    const id = await pendingRequest(O1);
    const creator = as("u2", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
    });
    expect(await reviewAccessRequest(id, "APPROVED", creator)).toEqual({
      error: "Unauthorised.",
    });
  });

  it("goes with the Organiser", async () => {
    await pendingRequest(O1);
    await prisma.organiser.delete({ where: { id: "o1" } });
    expect(await prisma.accessRequest.count()).toBe(0);
  });

  it("can be granted a manager directly", async () => {
    expect(
      await grant(O1, "u1", "ORGANISER_ADMIN", organiserManager())
    ).toEqual({ granted: true });
    expect(await organiserRole("u1")).toBe("ORGANISER_ADMIN");
  });
});
