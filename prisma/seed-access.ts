// Demo Helpers and Access requests, so every part of Helper management is
// there to try: the Manage hub's Needs attention, each Helpers page's
// Requests, Members and History, the requester's own view, and the reviewers'
// notifications.
//
// Runs after the main seed, and finds what it needs by email, name and title.
// Who reviews a request is worked out with the app's own rules (the Ability's
// manage_people), the way reviewerIds does in domains/roles/reviewers.ts,
// so the seeded notifications reach the people the app itself would notify.

import type {
  AccessRequestStatus,
  GrantRole,
  NotificationType,
  Prisma,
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
  grantRow,
  lowestRole,
  ROLE_LABELS,
  resourceColumn,
  resourceIdOf,
} from "../domains/roles/lib/roles";
import {
  RESOURCE_PATHS,
  reviewHref,
} from "../domains/access-requests/lib/constants";
import { askingKey } from "../domains/access-requests/lib/asking-key";
import { requesterName } from "../domains/access-requests/lib/labels";
// Types only: the registry itself is server-only.
import type { DataOf } from "../domains/notifications/registry";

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
  // How it ended, if it has. Approving gives `role`, the resource's lowest
  // when left out; revoking takes it back.
  outcome?: {
    status: Exclude<AccessRequestStatus, "PENDING">;
    by?: string; // reviewer's email; the requester for CANCELLED
    hoursAgo: number;
    role?: GrantRole;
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
          street: "2400 Lakeline Blvd",
          suburb: "Cedar Park",
          city: "Austin",
          state: "TX",
          postcode: "78613",
        },
      },
      description:
        "A young mission church in north Austin, meeting since 2024 while it gathers its first families. A priest is due to be assigned this year.",
      founded: "2024",
      timezone: "America/Chicago",
      weeklyServices: {
        create: [
          {
            day: "SUNDAY",
            name: "DIVINE_LITURGY",
            startTime: "08:00",
            endTime: "11:00",
          },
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
  const stGeorge = await church(
    "St. George & St. Rueiss Coptic Orthodox Church"
  );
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

  // Event Manager of one Event only: edits, publishes and cancels it, sees
  // its attendees, and chooses its Helpers. Nothing else at St. Mark.
  await prisma.grant.create({
    data: grantRow(
      { type: "EVENT", id: midnightPraise.id },
      await userId("eventstaff@example.com"),
      "EVENT_MANAGER",
      await userId("churchadmin2@example.com")
    ),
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
        role: "EVENT_EDITOR",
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
    // St. George: gives churchadmin3's Inbox something to show.
    {
      requester: "bishoy@example.com",
      on: stGeorge,
      message: "I can help with the servants' evenings.",
      askedHoursAgo: 8,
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

  // A notification as the app leaves it once fanned out and pushed: the fired
  // trigger, each recipient's inbox row and its sent delivery.
  async function notify<T extends NotificationType>(n: {
    type: T;
    key: string;
    data: DataOf<T>;
    snapshot: Prisma.InputJsonObject;
    userIds: string[];
    at: Date;
    readAt: Date | null;
  }) {
    await prisma.notificationTrigger.create({
      data: {
        type: n.type,
        key: n.key,
        data: n.data as Prisma.InputJsonValue,
        fireAt: n.at,
        enqueuedAt: n.at,
        firedAt: n.at,
        notifications: {
          create: n.userIds.map((userId) => ({
            userId,
            type: n.type,
            generation: 0,
            data: n.snapshot,
            createdAt: n.at,
            readAt: n.readAt,
            deliveries: {
              create: {
                channel: "PUSH",
                status: "SENT",
                attempts: 1,
                createdAt: n.at,
                sentAt: n.at,
              },
            },
          })),
        },
      },
    });
  }

  // Everyone's Grants, to work out who reviews what.
  const grantsOf = new Map<string, Grants>();
  const [platform, held] = await Promise.all([
    prisma.platformRoleAssignment.findMany(),
    prisma.grant.findMany(),
  ]);
  const of = (id: string) => {
    let g = grantsOf.get(id);
    if (!g) {
      g = { isPlatformAdmin: false, held: [] };
      grantsOf.set(id, g);
    }
    return g;
  };
  for (const r of platform) of(r.userId).isPlatformAdmin = true;
  for (const r of held)
    of(r.userId).held.push({ role: r.role, resourceId: resourceIdOf(r) });

  // Those who may choose the resource's people, other than the requester:
  // candidates hold a Grant somewhere along its chain. Platform admins hear
  // only when nobody else can review.
  function reviewersOf(r: Resource, requesterId: string): string[] {
    const chain = Object.values(r.chain);
    const reviewers = [...grantsOf.entries()]
      .filter(
        ([id, g]) =>
          id !== requesterId &&
          g.held.some((m) => chain.includes(m.resourceId)) &&
          buildAbility(g).can("manage_people", r.subject)
      )
      .map(([id]) => id);
    if (reviewers.length > 0) return reviewers;
    return [...grantsOf.entries()]
      .filter(([id, g]) => g.isPlatformAdmin && id !== requesterId)
      .map(([id]) => id);
  }

  for (const a of askings) {
    const requesterId = await userId(a.requester);
    const requester = await prisma.user.findUniqueOrThrow({
      where: { id: requesterId },
    });
    const resource = { type: a.on.type, id: a.on.id };
    const role = a.outcome?.role ?? lowestRole(a.on.type);
    const gaveGrant = ["APPROVED", "REVOKED"].includes(a.outcome?.status ?? "");
    const askedAt = hoursAgo(a.askedHoursAgo);
    const reviewerId = a.outcome?.by ? await userId(a.outcome.by) : null;

    const request = await prisma.accessRequest.create({
      data: {
        requesterId,
        resourceType: a.on.type,
        ...resourceColumn(a.on),
        message: a.message,
        createdAt: askedAt,
        ...(a.outcome && {
          status: a.outcome.status,
          reviewedBy: a.outcome.status === "CANCELLED" ? null : reviewerId,
          reviewedAt: hoursAgo(a.outcome.hoursAgo),
          grantedRole: gaveGrant ? role : null,
        }),
      },
    });

    // The Grant an approval gave, unless it was since revoked.
    if (a.outcome?.status === "APPROVED") {
      await prisma.grant.create({
        data: grantRow(a.on, requesterId, role, reviewerId),
      });
      of(requesterId).held.push({ role, resourceId: a.on.id });
    }

    // What reached the reviewers when it was asked, read once it is old.
    const sentAt = new Date(askedAt.getTime() + 60_000);
    await notify({
      type: "ROLE_REQUEST_RECEIVED",
      key: askingKey(request),
      data: { requestId: request.id, requesterId, resource },
      snapshot: {
        requesterName: requesterName(requester.name),
        resourceName: a.on.name,
        url: reviewHref(a.on.type, a.on.id, request.id),
      },
      userIds: reviewersOf(a.on, requesterId),
      at: sentAt,
      readAt: a.askedHoursAgo > 24 ? sentAt : null,
    });

    // And what reached the requester when it was decided.
    if (a.outcome?.status === "APPROVED" || a.outcome?.status === "DENIED") {
      const { status: decision } = a.outcome;
      const decidedAt = hoursAgo(a.outcome.hoursAgo);
      await notify({
        type: "ROLE_REQUEST_OUTCOME",
        key: askingKey(request),
        data: { requesterId, resource, decision, role },
        snapshot: {
          resourceName: a.on.name,
          decision,
          roleLabel: ROLE_LABELS[role],
          url: `/${RESOURCE_PATHS[a.on.type]}/${a.on.id}`,
        },
        userIds: [requesterId],
        at: decidedAt,
        readAt: decidedAt,
      });
    }
  }
}
