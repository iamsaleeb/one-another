// Demo Helpers and Access requests, so every part of Helper management is
// there to try: the Manage hub's Needs attention, each Helpers page's
// Requests, Members and History, the requester's own view, and the reviewers'
// notifications.
//
// Runs after the main seed, and finds what it needs by email, name and title.
// Who reviews a request is worked out with the app's own rules (the Ability
// and MANAGE_HELPERS), the way reviewerIds does in domains/roles/access.ts,
// so the seeded notifications reach the people the app itself would notify.

import type {
  AccessRequestStatus,
  PrismaClient,
  ResourceType,
} from "@prisma/client";
import {
  buildAbility,
  churchSubject,
  eventSubject,
  organiserSubject,
  seriesSubject,
} from "../domains/roles/lib/ability";
import type { Grants } from "../domains/roles/lib/grants";
import {
  MANAGE_HELPERS,
  RESOURCE_PATHS,
  reviewHref,
} from "../domains/access-requests/lib/constants";
import { askingKey } from "../domains/access-requests/lib/asking-key";

// The role an Access request asks for, as in domains/roles/access.ts.
const REQUESTED_ROLE: Record<ResourceType, string> = {
  EVENT: "EVENT_EDITOR",
  SERIES: "SERIES_SESSION_CREATOR",
  CHURCH: "EVENT_CREATOR",
  ORGANISER: "ORGANISER_EVENT_CREATOR",
};

const HOUR = 60 * 60 * 1000;
const hoursAgo = (n: number) => new Date(Date.now() - n * HOUR);

interface Resource {
  type: ResourceType;
  id: string;
  name: string;
  // The resource as the Ability sees it.
  subject: ReturnType<
    | typeof eventSubject
    | typeof seriesSubject
    | typeof churchSubject
    | typeof organiserSubject
  >;
  // The Church, Organiser, Series and Event a reviewer's Grant may sit on.
  chain: {
    churchId: string;
    organiserId?: string | null;
    seriesId?: string | null;
    eventId?: string;
  };
}

interface Asking {
  requester: string; // email
  on: Resource;
  message?: string;
  askedHoursAgo: number;
  // How it ended, if it has. Approving gives the Grant unless `gaveGrant` is
  // false; revoking takes it back.
  outcome?: {
    status: Exclude<AccessRequestStatus, "PENDING">;
    by?: string; // reviewer's email; the requester for CANCELLED
    hoursAgo: number;
  };
}

export async function seedAccess(prisma: PrismaClient) {
  // ── Lookups ────────────────────────────────────────────────────────────────

  const userId = async (email: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { email } })).id;

  const church = async (name: string): Promise<Resource> => {
    const c = await prisma.church.findFirstOrThrow({ where: { name } });
    return {
      type: "CHURCH",
      id: c.id,
      name: c.name,
      subject: churchSubject(c),
      chain: { churchId: c.id },
    };
  };
  const organiser = async (name: string): Promise<Resource> => {
    const o = await prisma.organiser.findFirstOrThrow({ where: { name } });
    return {
      type: "ORGANISER",
      id: o.id,
      name: o.name,
      subject: organiserSubject(o),
      chain: { churchId: o.churchId, organiserId: o.id },
    };
  };
  const series = async (name: string): Promise<Resource> => {
    const s = await prisma.series.findFirstOrThrow({ where: { name } });
    return {
      type: "SERIES",
      id: s.id,
      name: s.name,
      subject: seriesSubject(s),
      chain: {
        churchId: s.churchId,
        organiserId: s.organiserId,
        seriesId: s.id,
      },
    };
  };
  const event = async (title: string): Promise<Resource> => {
    const e = await prisma.event.findFirstOrThrow({ where: { title } });
    return {
      type: "EVENT",
      id: e.id,
      name: e.title,
      subject: eventSubject(e),
      chain: {
        churchId: e.churchId,
        organiserId: e.organiserId,
        seriesId: e.seriesId,
        eventId: e.id,
      },
    };
  };

  // ── A Church still waiting for its first admin ─────────────────────────────

  // Nobody runs it yet, so an Access request there goes to the platform
  // admins (see reviewerIds).
  await prisma.church.create({
    data: {
      name: "St. Verena Coptic Orthodox Church",
      address: {
        create: {
          street: "12 Main Rd",
          suburb: "Cardiff",
          city: "Newcastle",
          state: "NSW",
          postcode: "2285",
          latitude: -32.93862,
          longitude: 151.68508,
        },
      },
      description:
        "A young mission church in north Newcastle, meeting since 2024 while it gathers its first families. A priest is due to be assigned this year.",
      founded: "2024",
      serviceTimes: {
        create: [
          { day: "SUNDAY", time: "8:00 AM – 11:00 AM", type: "MORNING" },
        ],
      },
    },
  });

  // ── New users ──────────────────────────────────────────────────────────────

  const people: Array<[name: string, email: string]> = [
    // Event-level Grants
    ["Kirollos Mansour", "eventstaff@example.com"],
    ["Verena Gerges", "eventeditor@example.com"],
    // Asking to help
    ["Abanoub Rizk", "abanoub@example.com"],
    ["Christina Ayad", "christina@example.com"],
    ["Fady Botros", "fady@example.com"],
    ["Bishoy Hanna", "bishoy@example.com"],
    ["Mena Shenouda", "mena@example.com"],
    ["Rebecca Morcos", "rebecca@example.com"],
    ["Philopater Saad", "philopater@example.com"],
    ["Demiana Fouad", "demiana@example.com"],
    ["Youstina Malak", "youstina@example.com"],
    // Camp volunteers: more than the hub lists at once
    ["Andrew Gad", "camp1@example.com"],
    ["Mariam Habib", "camp2@example.com"],
    ["Joseph Ibrahim", "camp3@example.com"],
    ["Monica Wassef", "camp4@example.com"],
    ["Daniel Aziz", "camp5@example.com"],
    ["Irene Soliman", "camp6@example.com"],
    ["Michael Ghali", "camp7@example.com"],
    ["Sophia Nakhla", "camp8@example.com"],
  ];
  for (const [name, email] of people)
    await prisma.user.create({
      data: {
        name,
        email,
        emailVerified: new Date(),
        onboardingCompleted: true,
      },
    });

  // ── Resources ──────────────────────────────────────────────────────────────

  const stMark = await church("St. Mark Coptic Orthodox Church");
  const stVerena = await church("St. Verena Coptic Orthodox Church");
  const stMaryYouth = await organiser("St. Mary Youth");
  const sundaySchool = await organiser("St. Mary Sunday School");
  const youngAdults = await series("Young Adults Fellowship");
  const lenten = await series("Lenten Tasbeha Nights");
  const midnightPraise = await event(
    "Friday Midnight Praise — Feast of St. Mark"
  );
  const picnic = await event("Annual Church Family Picnic");
  const actsSession3 = await event(
    "Book of Acts — Session 3: Philip & the Ethiopian Eunuch"
  );
  const tasbehaWeek4 = await event("Lenten Tasbeha — Week 4: The Ascension");
  const camp = await event('St. Mary Summer Camp 2026 — "Called by Name"');
  const vestryMeeting = await event("Annual Vestry Meeting — St. Mark Church");

  // ── Event-level Grants ─────────────────────────────────────────────────────

  // Event manager of one Event only: edits it, sees and checks in its
  // attendees, and reviews its Helpers. Nothing else at St. Mark.
  await prisma.eventStaffAssignment.create({
    data: {
      userId: await userId("eventstaff@example.com"),
      eventId: midnightPraise.id,
      role: "EVENT_MANAGER",
      assignedBy: await userId("churchadmin2@example.com"),
    },
  });
  // Event editor of the picnic, given by the approved request below.

  // ── Access requests ────────────────────────────────────────────────────────

  const askings: Asking[] = [
    // St. Mark: one waiting at each level, for Deacon Mina's Needs attention.
    {
      requester: "abanoub@example.com",
      on: stMark,
      message:
        "I serve with the youth on Thursdays and would love to help set up events.",
      askedHoursAgo: 50,
    },
    {
      requester: "christina@example.com",
      on: youngAdults,
      message: "I can lead a session on prayer in daily life.",
      askedHoursAgo: 26,
    },
    {
      requester: "fady@example.com",
      on: midnightPraise,
      message: "I can run the sound for the night.",
      askedHoursAgo: 5,
    },
    // The requester's side: Mark Girgis can see his request under review.
    {
      requester: "user@example.com",
      on: actsSession3,
      message: "Happy to help with the readings.",
      askedHoursAgo: 2,
    },
    // On an Event that has happened: it waits on nobody, so it shows nowhere.
    {
      requester: "fady@example.com",
      on: vestryMeeting,
      askedHoursAgo: 400,
    },
    // The picnic's History: approved, declined, withdrawn and revoked.
    {
      requester: "eventeditor@example.com",
      on: picnic,
      message: "I organised the games last year.",
      askedHoursAgo: 300,
      outcome: {
        status: "APPROVED",
        by: "churchadmin2@example.com",
        hoursAgo: 290,
      },
    },
    {
      requester: "bishoy@example.com",
      on: picnic,
      askedHoursAgo: 280,
      outcome: {
        status: "DENIED",
        by: "churchadmin2@example.com",
        hoursAgo: 270,
      },
    },
    {
      requester: "christina@example.com",
      on: picnic,
      askedHoursAgo: 260,
      outcome: {
        status: "CANCELLED",
        by: "christina@example.com",
        hoursAgo: 255,
      },
    },
    {
      requester: "abanoub@example.com",
      on: picnic,
      askedHoursAgo: 240,
      outcome: {
        status: "REVOKED",
        by: "churchadmin2@example.com",
        hoursAgo: 100,
      },
    },
    // St. Mary: both Organisers, the Lenten Series and one of its sessions.
    {
      requester: "mena@example.com",
      on: stMaryYouth,
      message: "I'd like to help plan the youth meetings.",
      askedHoursAgo: 72,
    },
    {
      requester: "rebecca@example.com",
      on: sundaySchool,
      message: "I teach the grade 3 class and can help with events.",
      askedHoursAgo: 48,
    },
    {
      requester: "philopater@example.com",
      on: lenten,
      message: "I can lead the hymns for the remaining weeks.",
      askedHoursAgo: 30,
    },
    {
      requester: "demiana@example.com",
      on: tasbehaWeek4,
      askedHoursAgo: 12,
    },
    // A Church with no admin yet: only the platform admins are asked.
    {
      requester: "youstina@example.com",
      on: stVerena,
      message: "I help our priest's family organise the Sunday meals.",
      askedHoursAgo: 20,
    },
  ];
  // The camp's volunteers: more than Fr. Bishoy's hub lists at once.
  for (let i = 1; i <= 8; i++)
    askings.push({
      requester: `camp${i}@example.com`,
      on: camp,
      message: i % 2 ? "I can be a cabin leader." : undefined,
      askedHoursAgo: 8 - i * 0.5,
    });

  // Everyone's Grants, to work out who reviews what.
  const grantsOf = new Map<string, Grants>();
  const grantRows = await Promise.all([
    prisma.platformRoleAssignment.findMany(),
    prisma.churchMembership.findMany(),
    prisma.organiserMembership.findMany(),
    prisma.seriesStaffAssignment.findMany(),
    prisma.eventStaffAssignment.findMany(),
  ]);
  const of = (id: string) => {
    let g = grantsOf.get(id);
    if (!g) {
      g = {
        isPlatformAdmin: false,
        church: [],
        organiser: [],
        series: [],
        event: [],
      };
      grantsOf.set(id, g);
    }
    return g;
  };
  const [platform, churches, organisers, seriesStaff, eventStaff] = grantRows;
  for (const r of platform) of(r.userId).isPlatformAdmin = true;
  for (const r of churches) of(r.userId).church.push(r);
  for (const r of organisers) of(r.userId).organiser.push(r);
  for (const r of seriesStaff) of(r.userId).series.push(r);
  for (const r of eventStaff) of(r.userId).event.push(r);

  // Those who may manage the resource's Helpers, other than the requester:
  // candidates hold a Grant somewhere along its chain. Platform admins hear
  // only when nobody else can review.
  function reviewersOf(r: Resource, requesterId: string): string[] {
    const { churchId, organiserId, seriesId, eventId } = r.chain;
    const reviewers = [...grantsOf.entries()]
      .filter(
        ([id, g]) =>
          id !== requesterId &&
          (g.church.some((m) => m.churchId === churchId) ||
            (!!organiserId &&
              g.organiser.some((m) => m.organiserId === organiserId)) ||
            (!!seriesId && g.series.some((m) => m.seriesId === seriesId)) ||
            (!!eventId && g.event.some((m) => m.eventId === eventId))) &&
          buildAbility(g).can(MANAGE_HELPERS[r.type], r.subject)
      )
      .map(([id]) => id);
    if (reviewers.length > 0) return reviewers;
    return [...grantsOf.entries()]
      .filter(([id, g]) => g.isPlatformAdmin && id !== requesterId)
      .map(([id]) => id);
  }

  const resourceColumn = (r: Resource) =>
    ({
      EVENT: { eventId: r.id },
      SERIES: { seriesId: r.id },
      CHURCH: { churchId: r.id },
      ORGANISER: { organiserId: r.id },
    })[r.type];

  for (const a of askings) {
    const requesterId = await userId(a.requester);
    const requesterName = (
      await prisma.user.findUniqueOrThrow({
        where: { id: requesterId },
      })
    ).name;
    const role = REQUESTED_ROLE[a.on.type];
    const askedAt = hoursAgo(a.askedHoursAgo);
    const reviewerId = a.outcome?.by ? await userId(a.outcome.by) : null;

    const request = await prisma.accessRequest.create({
      data: {
        requesterId,
        resourceType: a.on.type,
        ...resourceColumn(a.on),
        requestedRole: role,
        message: a.message,
        createdAt: askedAt,
        ...(a.outcome && {
          status: a.outcome.status,
          reviewedBy: a.outcome.status === "CANCELLED" ? null : reviewerId,
          reviewedAt: hoursAgo(a.outcome.hoursAgo),
          gaveGrant: ["APPROVED", "REVOKED"].includes(a.outcome.status),
        }),
      },
    });

    // The Grant an approval gave, unless it was since revoked.
    if (a.outcome?.status === "APPROVED") {
      if (a.on.type !== "EVENT")
        throw new Error("Seed only approves Event requests.");
      await prisma.eventStaffAssignment.create({
        data: {
          userId: requesterId,
          eventId: a.on.id,
          role: "EVENT_EDITOR",
          assignedBy: reviewerId,
        },
      });
      of(requesterId).event.push({ eventId: a.on.id, role: "EVENT_EDITOR" });
    }

    // What reached the reviewers when it was asked, read once it is old.
    const sentAt = new Date(askedAt.getTime() + 60_000);
    const readAt = a.askedHoursAgo > 24 ? sentAt : null;
    for (const id of reviewersOf(a.on, requesterId))
      await prisma.notification.create({
        data: {
          userId: id,
          type: "ROLE_REQUEST_RECEIVED",
          title: "New helper request",
          body: `${requesterName ?? "Someone"} asked to help with ${a.on.name}.`,
          data: {
            type: "access_request",
            url: reviewHref(a.on.type, a.on.id, request.id),
          },
          dedupeKey: askingKey(request),
          scheduledFor: sentAt,
          sentAt,
          readAt,
        },
      });

    // And what reached the requester when it was decided.
    if (a.outcome?.status === "APPROVED" || a.outcome?.status === "DENIED") {
      const decidedAt = hoursAgo(a.outcome.hoursAgo);
      await prisma.notification.create({
        data: {
          userId: requesterId,
          type: "ROLE_REQUEST_OUTCOME",
          ...(a.outcome.status === "APPROVED"
            ? {
                title: "Request approved",
                body: `You can now help with ${a.on.name}.`,
              }
            : {
                title: "Request declined",
                body: `Your request to help with ${a.on.name} was declined.`,
              }),
          data: {
            type: "access_request",
            url: `/${RESOURCE_PATHS[a.on.type]}/${a.on.id}`,
          },
          dedupeKey: askingKey(request),
          scheduledFor: decidedAt,
          sentAt: decidedAt,
          readAt: decidedAt,
        },
      });
    }
  }
}
