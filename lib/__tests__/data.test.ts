jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    event: { findMany: jest.fn(), findUnique: jest.fn() },
    church: { findMany: jest.fn(), findUnique: jest.fn() },
    series: { findMany: jest.fn(), findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
    churchMembership: { findMany: jest.fn() },
    churchFollower: { findMany: jest.fn(), findUnique: jest.fn() },
    seriesFollower: { findUnique: jest.fn() },
    eventAttendee: { findMany: jest.fn(), findUnique: jest.fn() },
    savedEvent: { findMany: jest.fn(), findUnique: jest.fn() },
  },
}));

import {
  getEventById,
  getEventAttendees,
  getMyEventsPaged,
  getMyRegistrationsPaged,
  getFollowedChurchEventsPaged,
  getUpcomingEventsPaged,
  getIsEventSaved,
} from "@/domains/events/actions/data";
import {
  getChurches,
  getChurchById,
  getMyChurchFollow,
  getMyFollowedChurchIds,
} from "@/domains/churches/actions/data";
import {
  getSeries,
  getSeriesById,
  getMySeriesFollow,
  getSeriesForEvent,
} from "@/domains/series/actions/data";
import {
  searchEventsAndChurches,
  getProfileUser,
} from "@/domains/profile/actions/data";
import { ADDRESS_SELECT } from "@/domains/locations/dal/addresses";
import { cacheTag } from "next/cache";
import { prisma } from "@/lib/db";

const mockEventFindMany = prisma.event.findMany as jest.Mock;
const mockEventFindUnique = prisma.event.findUnique as jest.Mock;
const mockChurchFindMany = prisma.church.findMany as jest.Mock;
const mockChurchFindUnique = prisma.church.findUnique as jest.Mock;
const mockSeriesFindMany = prisma.series.findMany as jest.Mock;
const mockSeriesFindUnique = prisma.series.findUnique as jest.Mock;
const mockEventAttendeeFindMany = prisma.eventAttendee.findMany as jest.Mock;
const mockSavedEventFindUnique = prisma.savedEvent.findUnique as jest.Mock;
const mockChurchFollowerFindMany = prisma.churchFollower.findMany as jest.Mock;
const mockChurchFollowerFindUnique = prisma.churchFollower
  .findUnique as jest.Mock;
const mockSeriesFollowerFindUnique = prisma.seriesFollower
  .findUnique as jest.Mock;
const mockUserFindUnique = prisma.user.findUnique as jest.Mock;

const sampleEvent = {
  id: "evt-1",
  title: "Sunday Service",
  datetime: "2026-03-16T09:00:00Z",
  location: "Main Hall",
  category: "YOUTH_MEETING",
  createdAt: new Date(),
  savedBy: [],
};

const sampleChurch = {
  id: "ch-1",
  name: "Grace Church",
  address: {
    id: "addr-1",
    street: "123 Church St",
    suburb: "Guildford",
    city: "Sydney",
    state: "NSW",
    postcode: "2161",
  },
  serviceTimes: [],
  events: [],
};

const sampleSeries = {
  id: "ser-1",
  name: "Bible Study Series",
  description: "Weekly Bible study",
  cadence: "WEEKLY",
  location: "Room 101",
  category: "BIBLE_STUDY",
  churchId: "ch-1",
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("getEventById", () => {
  it("returns the matching event without per-user attendance data", async () => {
    mockEventFindUnique.mockResolvedValue(sampleEvent);
    const result = await getEventById("evt-1");
    expect(result).toEqual(sampleEvent);
    expect(mockEventFindUnique).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      include: {
        church: {
          select: { id: true, name: true, address: { select: ADDRESS_SELECT } },
        },
        address: { select: ADDRESS_SELECT },
        organiser: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        _count: { select: { attendees: true } },
      },
    });
  });

  it("goes stale with the Series and Organiser whose names it shows", async () => {
    mockEventFindUnique.mockResolvedValue({
      ...sampleEvent,
      seriesId: "s-1",
      organiserId: "o-1",
    });
    await getEventById("evt-1");
    const tags = (cacheTag as jest.Mock).mock.calls.flat();
    expect(tags).toEqual(
      expect.arrayContaining(["event-evt-1", "series-s-1", "organiser-o-1"])
    );
  });

  it("does not include attendees in the query", async () => {
    mockEventFindUnique.mockResolvedValue(sampleEvent);
    await getEventById("evt-1");
    expect(mockEventFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.not.objectContaining({ attendees: expect.anything() }),
      })
    );
  });

  it("returns null when the event does not exist", async () => {
    mockEventFindUnique.mockResolvedValue(null);
    expect(await getEventById("not-found")).toBeNull();
  });
});

describe("getChurches", () => {
  it("returns churches ordered by name with only list-card fields selected", async () => {
    const listChurch = {
      id: "ch-1",
      name: "Grace Church",
      photoUrl: null,
      address: { suburb: "Guildford", city: "Sydney" },
    };
    mockChurchFindMany.mockResolvedValue([listChurch]);
    const result = await getChurches();
    expect(result).toEqual([listChurch]);
    expect(mockChurchFindMany).toHaveBeenCalledWith({
      select: {
        id: true,
        name: true,
        photoUrl: true,
        address: { select: { suburb: true, city: true } },
      },
      orderBy: { name: "asc" },
    });
  });
});

describe("getMyFollowedChurchIds", () => {
  it("returns the ids of churches the user follows", async () => {
    mockChurchFollowerFindMany.mockResolvedValue([
      { churchId: "ch-1" },
      { churchId: "ch-2" },
    ]);

    const result = await getMyFollowedChurchIds("user-1");

    expect(result).toEqual(["ch-1", "ch-2"]);
    expect(mockChurchFollowerFindMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      select: { churchId: true },
    });
    expect(cacheTag).toHaveBeenCalledWith("user-follows-user-1");
  });
});

describe("getChurchById", () => {
  it("returns the matching church without per-user follow data", async () => {
    mockChurchFindUnique.mockResolvedValue(sampleChurch);
    const result = await getChurchById("ch-1");
    expect(result).toEqual(sampleChurch);
    expect(mockChurchFindUnique).toHaveBeenCalledWith({
      where: { id: "ch-1" },
      include: {
        address: true,
        serviceTimes: true,
        events: {
          where: { endDatetime: { gt: expect.any(Date) }, isDraft: false },
          orderBy: { datetime: "asc" },
          take: 20,
          include: { organiser: { select: { name: true } } },
        },
        series: {
          orderBy: { createdAt: "desc" },
          include: {
            address: { select: ADDRESS_SELECT },
            _count: {
              select: {
                events: {
                  where: {
                    endDatetime: { gt: expect.any(Date) },
                    isDraft: false,
                  },
                },
              },
            },
          },
        },
        organisers: {
          select: { id: true, name: true, description: true, photoUrl: true },
          orderBy: { name: "asc" },
        },
        _count: { select: { followers: true } },
      },
    });
  });

  it("does not include followers in the query", async () => {
    mockChurchFindUnique.mockResolvedValue(sampleChurch);
    await getChurchById("ch-1");
    expect(mockChurchFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.not.objectContaining({ followers: expect.anything() }),
      })
    );
  });

  it("returns null when the church does not exist", async () => {
    mockChurchFindUnique.mockResolvedValue(null);
    expect(await getChurchById("missing")).toBeNull();
  });
});

describe("getMyChurchFollow", () => {
  it("queries churchFollower with compound key", async () => {
    const followRecord = { userId: "user-1" };
    mockChurchFollowerFindUnique.mockResolvedValue(followRecord);

    const result = await getMyChurchFollow("ch-1", "user-1");

    expect(result).toEqual(followRecord);
    expect(mockChurchFollowerFindUnique).toHaveBeenCalledWith({
      where: { churchId_userId: { churchId: "ch-1", userId: "user-1" } },
      select: { userId: true },
    });
  });

  it("returns null when user is not following", async () => {
    mockChurchFollowerFindUnique.mockResolvedValue(null);
    expect(await getMyChurchFollow("ch-1", "user-99")).toBeNull();
  });
});

describe("searchEventsAndChurches", () => {
  it("keeps to the Churches a follower follows", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    await searchEventsAndChurches({ query: "grace", followerId: "u1" });

    const followed = { followers: { some: { userId: "u1" } } };
    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ church: followed }),
      })
    );
    expect(mockChurchFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining(followed),
      })
    );
    expect(cacheTag).toHaveBeenCalledWith("user-follows-u1");
  });

  it("runs parallel queries for events and churches", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);
    mockChurchFindMany.mockResolvedValue([sampleChurch]);

    const result = await searchEventsAndChurches({ query: "grace" });

    expect(result).toEqual({ events: [sampleEvent], churches: [sampleChurch] });
  });

  it("searches events across title, location, Organiser, and Category label", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    await searchEventsAndChurches({ query: "worship" });

    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          endDatetime: expect.objectContaining({ gt: expect.any(Date) }),
          OR: [
            { title: { contains: "worship", mode: "insensitive" } },
            { location: { contains: "worship", mode: "insensitive" } },
            {
              address: {
                OR: ["street", "suburb", "city", "postcode"].map((part) => ({
                  [part]: { contains: "worship", mode: "insensitive" },
                })),
              },
            },
            {
              organiser: {
                name: { contains: "worship", mode: "insensitive" },
              },
            },
            { category: { in: [] } },
          ],
        }),
      })
    );
  });

  it("matches search text against Category labels, as ids", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    await searchEventsAndChurches({ query: "Camp" });

    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([{ category: { in: ["CAMP"] } }]),
        }),
      })
    );
  });

  it("filters events by Category id", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    await searchEventsAndChurches({ query: "", category: "CAMP" });

    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ category: "CAMP" }),
      })
    );
  });

  it("searches churches across name and address fields", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    await searchEventsAndChurches({ query: "baptist" });

    expect(mockChurchFindMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { name: { contains: "baptist", mode: "insensitive" } },
          {
            address: {
              OR: [
                { street: { contains: "baptist", mode: "insensitive" } },
                { suburb: { contains: "baptist", mode: "insensitive" } },
                { city: { contains: "baptist", mode: "insensitive" } },
                { postcode: { contains: "baptist", mode: "insensitive" } },
              ],
            },
          },
        ],
      },
      select: {
        id: true,
        name: true,
        addressId: true,
        address: { select: { suburb: true, city: true } },
      },
    });
  });

  it("returns empty arrays when nothing matches", async () => {
    mockEventFindMany.mockResolvedValue([]);
    mockChurchFindMany.mockResolvedValue([]);

    expect(await searchEventsAndChurches({ query: "zzznomatch" })).toEqual({
      events: [],
      churches: [],
    });
  });

  it("returns empty arrays when no filters provided", async () => {
    expect(await searchEventsAndChurches({ query: "" })).toEqual({
      events: [],
      churches: [],
    });
  });

  it("filters events by type=events only", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);

    const result = await searchEventsAndChurches({
      query: "grace",
      type: "events",
    });

    expect(result.churches).toEqual([]);
    expect(mockChurchFindMany).not.toHaveBeenCalled();
  });

  it("filters to churches only when type=churches", async () => {
    mockChurchFindMany.mockResolvedValue([sampleChurch]);

    const result = await searchEventsAndChurches({
      query: "grace",
      type: "churches",
    });

    expect(result.events).toEqual([]);
  });
});

describe("getSeries", () => {
  it("returns all series ordered by createdAt desc with event count", async () => {
    const seriesWithCount = { ...sampleSeries, _count: { events: 3 } };
    mockSeriesFindMany.mockResolvedValue([seriesWithCount]);

    const result = await getSeries();

    expect(result).toEqual([seriesWithCount]);
    expect(mockSeriesFindMany).toHaveBeenCalledWith({
      orderBy: { createdAt: "desc" },
      include: {
        address: { select: ADDRESS_SELECT },
        church: { select: { address: { select: ADDRESS_SELECT } } },
        _count: {
          select: {
            events: {
              where: { endDatetime: { gt: expect.any(Date) }, isDraft: false },
            },
          },
        },
      },
    });
  });

  it("returns empty array when no series exist", async () => {
    mockSeriesFindMany.mockResolvedValue([]);
    expect(await getSeries()).toEqual([]);
  });
});

describe("getSeriesById", () => {
  it("returns the matching series without per-user follow data", async () => {
    const fullSeries = {
      ...sampleSeries,
      church: { id: "ch-1", name: "Grace Church" },
      events: [sampleEvent],
    };
    mockSeriesFindUnique.mockResolvedValue(fullSeries);

    const result = await getSeriesById("ser-1");

    expect(result).toEqual(fullSeries);
    expect(mockSeriesFindUnique).toHaveBeenCalledWith({
      where: { id: "ser-1" },
      include: {
        church: {
          select: { id: true, name: true, address: { select: ADDRESS_SELECT } },
        },
        address: { select: ADDRESS_SELECT },
        organiser: { select: { id: true, name: true } },
        events: {
          where: { endDatetime: { gt: expect.any(Date) }, isDraft: false },
          orderBy: { datetime: "asc" },
          include: { organiser: { select: { name: true } } },
        },
        _count: { select: { followers: true } },
      },
    });
  });

  it("does not include followers in the query", async () => {
    mockSeriesFindUnique.mockResolvedValue(null);
    await getSeriesById("ser-1");
    expect(mockSeriesFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.not.objectContaining({ followers: expect.anything() }),
      })
    );
  });

  it("returns null when series does not exist", async () => {
    mockSeriesFindUnique.mockResolvedValue(null);
    expect(await getSeriesById("not-found")).toBeNull();
  });
});

describe("getMySeriesFollow", () => {
  it("queries seriesFollower with compound key", async () => {
    const followRecord = { userId: "user-1" };
    mockSeriesFollowerFindUnique.mockResolvedValue(followRecord);

    const result = await getMySeriesFollow("ser-1", "user-1");

    expect(result).toEqual(followRecord);
    expect(mockSeriesFollowerFindUnique).toHaveBeenCalledWith({
      where: { seriesId_userId: { seriesId: "ser-1", userId: "user-1" } },
      select: { userId: true },
    });
  });

  it("returns null when user is not following", async () => {
    mockSeriesFollowerFindUnique.mockResolvedValue(null);
    expect(await getMySeriesFollow("ser-1", "user-99")).toBeNull();
  });
});

describe("getEventAttendees", () => {
  const sampleAttendees = [
    {
      id: "ea-1",
      selectedDays: [],
      responses: [{ id: "r-1", answer: "+61400000000" }],
      _count: { responses: 2 },
      user: { id: "user-1", name: "Alice", email: "alice@example.com" },
    },
    {
      id: "ea-2",
      selectedDays: [],
      responses: [],
      _count: { responses: 0 },
      user: { id: "user-2", name: "Bob", email: "bob@example.com" },
    },
  ];

  it("returns attendees for the given event ordered by createdAt asc", async () => {
    mockEventAttendeeFindMany.mockResolvedValue(sampleAttendees);

    const result = await getEventAttendees("evt-1");

    expect(result).toEqual([
      {
        id: "ea-1",
        selectedDays: [],
        user: sampleAttendees[0].user,
        phones: [{ id: "r-1", answer: "+61400000000" }],
        answerCount: 2,
      },
      {
        id: "ea-2",
        selectedDays: [],
        user: sampleAttendees[1].user,
        phones: [],
        answerCount: 0,
      },
    ]);
    expect(mockEventAttendeeFindMany).toHaveBeenCalledWith({
      where: { eventId: "evt-1" },
      select: {
        id: true,
        selectedDays: true,
        user: { select: { id: true, name: true, email: true } },
        responses: {
          where: { answer: { not: null }, question: { type: "PHONE" } },
          select: { id: true, answer: true },
          orderBy: { question: { order: "asc" } },
        },
        _count: { select: { responses: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  });

  it("returns an empty array when no one has registered", async () => {
    mockEventAttendeeFindMany.mockResolvedValue([]);

    const result = await getEventAttendees("evt-empty");

    expect(result).toEqual([]);
    expect(mockEventAttendeeFindMany).toHaveBeenCalledWith({
      where: { eventId: "evt-empty" },
      select: {
        id: true,
        selectedDays: true,
        user: { select: { id: true, name: true, email: true } },
        responses: {
          where: { answer: { not: null }, question: { type: "PHONE" } },
          select: { id: true, answer: true },
          orderBy: { question: { order: "asc" } },
        },
        _count: { select: { responses: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  });
});

describe("getProfileUser", () => {
  it("returns phone and dateOfBirth for the given user", async () => {
    const profileData = {
      phone: "+61400000000",
      dateOfBirth: new Date("1990-01-01"),
    };
    mockUserFindUnique.mockResolvedValue(profileData);

    const result = await getProfileUser("user-1");

    expect(result).toEqual(profileData);
    expect(mockUserFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { phone: true, dateOfBirth: true },
    });
  });

  it("returns null when the user does not exist", async () => {
    mockUserFindUnique.mockResolvedValue(null);
    expect(await getProfileUser("user-missing")).toBeNull();
  });
});

describe("getSeriesForEvent", () => {
  it("returns slim series data for event creation", async () => {
    const seriesData = {
      id: "ser-1",
      name: "Bible Study Series",
      church: { id: "ch-1", name: "Grace Church" },
    };
    mockSeriesFindUnique.mockResolvedValue(seriesData);

    const result = await getSeriesForEvent("ser-1");

    expect(result).toEqual(seriesData);
    expect(mockSeriesFindUnique).toHaveBeenCalledWith({
      where: { id: "ser-1" },
      select: {
        id: true,
        name: true,
        location: true,
        atChurch: true,
        address: { select: ADDRESS_SELECT },
        organiserId: true,
        organiser: { select: { id: true, name: true } },
        church: {
          select: {
            id: true,
            name: true,
            address: { select: ADDRESS_SELECT },
          },
        },
      },
    });
  });

  it("returns null when the series does not exist", async () => {
    mockSeriesFindUnique.mockResolvedValue(null);
    expect(await getSeriesForEvent("ser-missing")).toBeNull();
  });
});

const pagedEvent = {
  id: "evt-1",
  title: "Sunday Service",
  datetime: new Date("2026-06-01T09:00:00Z"),
  location: "Main Hall",
  category: "YOUTH_MEETING",
  cancelledAt: null,
  isDraft: false,
  photoUrl: null,
  church: { name: "Grace Church" },
};

describe("getMyEventsPaged", () => {
  it("lists Events the user registered for, saved, or follows the Series of", async () => {
    mockEventFindMany.mockResolvedValue([{ ...pagedEvent, attendees: [] }]);
    const result = await getMyEventsPaged("user-1", null);
    expect(result.items).toEqual([{ ...pagedEvent, isRegistered: false }]);
    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { attendees: { some: { userId: "user-1" } } },
            { savedBy: { some: { userId: "user-1" } } },
            { series: { followers: { some: { userId: "user-1" } } } },
          ],
        }),
      })
    );
  });

  it("marks the Events the user registered for", async () => {
    mockEventFindMany.mockResolvedValue([
      { ...pagedEvent, attendees: [{ id: "a1" }] },
    ]);
    const result = await getMyEventsPaged("user-1", null);
    expect(result.items[0].isRegistered).toBe(true);
    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          attendees: {
            where: { userId: "user-1" },
            select: { id: true },
            take: 1,
          },
        }),
      })
    );
  });

  it("returns null nextCursor when at last page", async () => {
    mockEventFindMany.mockResolvedValue([{ ...pagedEvent, attendees: [] }]);
    const result = await getMyEventsPaged("user-1", null);
    expect(result.nextCursor).toBeNull();
  });

  it("goes stale with any Event it lists", async () => {
    mockEventFindMany.mockResolvedValue([{ ...pagedEvent, attendees: [] }]);
    await getMyEventsPaged("user-1", null);
    expect(cacheTag).toHaveBeenCalledWith(`event-${pagedEvent.id}`);
  });
});

describe("getMyRegistrationsPaged", () => {
  it("lists only the Events the user registered for", async () => {
    mockEventFindMany.mockResolvedValue([
      { ...pagedEvent, attendees: [{ id: "a1" }] },
    ]);
    const result = await getMyRegistrationsPaged("user-1", null);
    expect(result.items).toEqual([{ ...pagedEvent, isRegistered: true }]);
    const { where } = mockEventFindMany.mock.calls[0][0];
    expect(where.attendees).toEqual({ some: { userId: "user-1" } });
    expect(where.OR).toBeUndefined();
  });

  it("goes stale when the user's registrations change", async () => {
    mockEventFindMany.mockResolvedValue([]);
    await getMyRegistrationsPaged("user-1", null);
    expect(cacheTag).toHaveBeenCalledWith("user-events-user-1");
  });
});

describe("getFollowedChurchEventsPaged", () => {
  it("returns events from followed churches, first page", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);

    const result = await getFollowedChurchEventsPaged("user-1", null);

    expect(mockChurchFollowerFindMany).not.toHaveBeenCalled();
    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          church: { followers: { some: { userId: "user-1" } } },
          isDraft: false,
          endDatetime: { gt: expect.any(Date) },
        }),
        orderBy: [{ datetime: "asc" }, { id: "asc" }],
        take: 11,
      })
    );
    expect(result.items).toHaveLength(1);
    expect(result.nextCursor).toBeNull();
  });

  it("returns nextCursor when more pages exist", async () => {
    const events = Array.from({ length: 11 }, (_, i) => ({
      ...sampleEvent,
      id: `evt-${i}`,
    }));
    mockEventFindMany.mockResolvedValue(events);

    const result = await getFollowedChurchEventsPaged("user-1", null);

    expect(result.items).toHaveLength(10);
    expect(result.nextCursor).toBe("evt-9");
  });

  it("passes cursor when provided", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);

    await getFollowedChurchEventsPaged("user-1", "cursor-id");

    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: "cursor-id" },
        skip: 1,
      })
    );
  });

  it("returns empty page when user follows no churches", async () => {
    mockEventFindMany.mockResolvedValue([]);

    const result = await getFollowedChurchEventsPaged("user-1", null);

    expect(result.items).toHaveLength(0);
    expect(result.nextCursor).toBeNull();
  });
});

describe("getUpcomingEventsPaged", () => {
  it("returns every upcoming event", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);

    const result = await getUpcomingEventsPaged(null);

    expect(mockChurchFollowerFindMany).not.toHaveBeenCalled();
    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDraft: false,
          endDatetime: { gt: expect.any(Date) },
        }),
      })
    );
    expect(result.items).toHaveLength(1);
  });

  it("returns nextCursor when more pages exist", async () => {
    const events = Array.from({ length: 11 }, (_, i) => ({
      ...sampleEvent,
      id: `evt-${i}`,
    }));
    mockEventFindMany.mockResolvedValue(events);

    const result = await getUpcomingEventsPaged(null);

    expect(result.items).toHaveLength(10);
    expect(result.nextCursor).toBe("evt-9");
  });

  it("passes cursor when provided", async () => {
    mockEventFindMany.mockResolvedValue([sampleEvent]);

    await getUpcomingEventsPaged("cursor-id");

    expect(mockEventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: "cursor-id" },
        skip: 1,
      })
    );
  });
});

describe("getIsEventSaved", () => {
  it("returns true when a savedEvent record exists", async () => {
    mockSavedEventFindUnique.mockResolvedValue({ id: "se-1" });
    const result = await getIsEventSaved("evt-1", "user-1");
    expect(result).toBe(true);
    expect(mockSavedEventFindUnique).toHaveBeenCalledWith({
      where: { userId_eventId: { userId: "user-1", eventId: "evt-1" } },
      select: { id: true },
    });
  });

  it("returns false when no record exists", async () => {
    mockSavedEventFindUnique.mockResolvedValue(null);
    expect(await getIsEventSaved("evt-1", "user-99")).toBe(false);
  });
});
