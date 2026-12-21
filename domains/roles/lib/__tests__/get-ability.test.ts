jest.mock("server-only", () => ({}));
jest.mock("react", () => ({ cache: (fn: unknown) => fn }));
jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/db", () => ({
  prisma: {
    platformRoleAssignment: { findFirst: jest.fn() },
    grant: { findMany: jest.fn() },
  },
}));

import { subject } from "@casl/ability";
import type { Event, Grant, GrantRole } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getAbility, getSessionUserId } from "../get-ability";
import { systemAbility } from "../system-ability";

const mockAuth = auth as unknown as jest.Mock;
const mockPlatform = prisma.platformRoleAssignment.findFirst as jest.Mock;
const mockGrants = prisma.grant.findMany as jest.Mock;

// A row of the grants table: one id set, the others null.
const row = (role: GrantRole, id: Partial<Grant>) => ({
  role,
  churchId: null,
  organiserId: null,
  seriesId: null,
  eventId: null,
  ...id,
});

const e1 = subject("Event", {
  id: "e1",
  churchId: "c1",
  organiserId: "o1",
  seriesId: "s1",
} as Event);

beforeEach(() => {
  jest.clearAllMocks();
  mockPlatform.mockResolvedValue(null);
  mockGrants.mockResolvedValue([]);
});

describe("getAbility", () => {
  it("guest: no session → empty Ability, no DB queries", async () => {
    mockAuth.mockResolvedValue(null);
    const ability = await getAbility();
    expect(ability.rules).toHaveLength(0);
    expect(mockGrants).not.toHaveBeenCalled();
  });

  it("loads all Grants for the session user", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockGrants.mockResolvedValue([
      row("SERIES_SESSION_CREATOR", { seriesId: "s1" }),
    ]);
    const ability = await getAbility();
    expect(mockGrants).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "u1" } })
    );
    expect(ability.can("create", e1)).toBe(true);
    expect(ability.can("update", e1)).toBe(false);
  });

  it.each([
    row("CHURCH_ADMIN", { churchId: "c1" }),
    row("ORGANISER_MANAGER", { organiserId: "o1" }),
    row("SERIES_MANAGER", { seriesId: "s1" }),
    row("EVENT_EDITOR", { eventId: "e1" }),
  ])("a $role row reaches the Event under it", async (held) => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockGrants.mockResolvedValue([held]);
    const ability = await getAbility();
    expect(ability.can("update", e1)).toBe(true);
  });

  it("platform admin comes from the DB, not the session", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1", isPlatformAdmin: false } });
    mockPlatform.mockResolvedValue({ role: "PLATFORM_ADMIN" });
    const ability = await getAbility();
    expect(ability.can("manage", "all")).toBe(true);
  });

  it("ignores Grants claimed in the session token", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "u1",
        isPlatformAdmin: true,
        churchMemberships: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
      },
    });
    const ability = await getAbility();
    expect(ability.can("update", e1)).toBe(false);
    expect(ability.can("manage", "all")).toBe(false);
  });
});

describe("getSessionUserId", () => {
  it("returns null for guests and empty ids", async () => {
    mockAuth.mockResolvedValue(null);
    expect(await getSessionUserId()).toBeNull();
    mockAuth.mockResolvedValue({ user: { id: "" } });
    expect(await getSessionUserId()).toBeNull();
  });

  it("returns the session user id", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    expect(await getSessionUserId()).toBe("u1");
  });
});

describe("systemAbility", () => {
  it("may do everything without a session", () => {
    expect(systemAbility().can("delete", e1)).toBe(true);
    expect(mockAuth).not.toHaveBeenCalled();
  });
});
