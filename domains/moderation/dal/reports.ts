import "server-only";

import type {
  Prisma,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { isPlatformAdmin, type AppAbility } from "@/domains/roles/lib/ability";
import type { ReportSnapshot, ReportTarget } from "../lib/targets";

// What platform admins see of Reports. Anyone else sees none. Not cached: two
// admins must not work from what one of them has already dealt with.

// A long backlog is worked from the front, so the list stops here.
const SHOWN = 50;

export interface ReportGroup {
  target: ReportTarget;
  name: string;
  // The most recent report's.
  reason: ReportReason;
  count: number;
  status: ReportStatus;
  // How long an open target has waited, or when a done one was dealt with.
  at: Date;
}

const nameIn = (snapshot: Prisma.JsonValue) =>
  (snapshot as unknown as ReportSnapshot).name;

// A target with its reports summed up.
interface GroupRow {
  type: ReportTargetType;
  id: string;
  at: Date;
  count: number;
}

// Targets waiting to be reviewed, longest first; or those with nothing open,
// latest dealt with first.
export async function getReportGroups(
  ability: AppAbility,
  tab: "open" | "done"
): Promise<ReportGroup[]> {
  if (!isPlatformAdmin(ability)) return [];

  const rows = await (tab === "open"
    ? prisma.$queryRaw<GroupRow[]>`
        SELECT target_type::text AS type, target_id AS id,
          min(created_at) AS at, count(*)::int AS count
        FROM reports WHERE status = 'OPEN'
        GROUP BY target_type, target_id
        ORDER BY at ASC, id ASC LIMIT ${SHOWN}`
    : prisma.$queryRaw<GroupRow[]>`
        SELECT target_type::text AS type, target_id AS id,
          max(resolved_at) AS at, count(*)::int AS count
        FROM reports
        GROUP BY target_type, target_id
        HAVING bool_and(status <> 'OPEN')
        ORDER BY at DESC, id ASC LIMIT ${SHOWN}`);
  if (rows.length === 0) return [];

  const latest = await prisma.report.findMany({
    where: {
      OR: rows.map(({ type, id }) => ({ targetType: type, targetId: id })),
      ...(tab === "open" ? { status: "OPEN" as const } : {}),
    },
    distinct: ["targetType", "targetId"],
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      targetType: true,
      targetId: true,
      reason: true,
      status: true,
      snapshot: true,
    },
  });
  const byTarget = new Map(
    latest.map((r) => [`${r.targetType}:${r.targetId}`, r])
  );
  return rows.flatMap(({ type, id, at, count }) => {
    const report = byTarget.get(`${type}:${id}`);
    return report
      ? [
          {
            target: { type, id },
            name: nameIn(report.snapshot),
            reason: report.reason,
            status: report.status,
            count,
            at,
          },
        ]
      : [];
  });
}

// How many targets wait to be reviewed.
export async function countReportedTargets(
  ability: AppAbility
): Promise<number> {
  if (!isPlatformAdmin(ability)) return 0;
  const targets = await prisma.report.groupBy({
    by: ["targetType", "targetId"],
    where: { status: "OPEN" },
  });
  return targets.length;
}

// The target as it is now. Only an Event or a Series can be removed.
interface Current {
  exists: boolean;
  removed: { at: Date; reason: string | null } | null;
  // The removed Series an Event is a session of, which hides it too.
  inRemovedSeries: string | null;
  createdByName: string | null;
}

const PLAIN = { removed: null, inRemovedSeries: null, createdByName: null };

const REMOVABLE = {
  removedAt: true,
  removalReason: true,
  createdBy: { select: { name: true } },
} as const;

const removal = (row: {
  removedAt: Date | null;
  removalReason: string | null;
}) => (row.removedAt ? { at: row.removedAt, reason: row.removalReason } : null);

async function currentOf({ type, id }: ReportTarget): Promise<Current> {
  const where = { id };
  const select = { id: true } as const;
  switch (type) {
    case "EVENT": {
      const event = await prisma.event.findUnique({
        where,
        select: {
          ...REMOVABLE,
          series: { select: { id: true, removedAt: true } },
        },
      });
      return {
        exists: !!event,
        removed: event && removal(event),
        inRemovedSeries: event?.series?.removedAt ? event.series.id : null,
        createdByName: event?.createdBy?.name ?? null,
      };
    }
    case "SERIES": {
      const series = await prisma.series.findUnique({
        where,
        select: REMOVABLE,
      });
      return {
        exists: !!series,
        removed: series && removal(series),
        inRemovedSeries: null,
        createdByName: series?.createdBy?.name ?? null,
      };
    }
    case "ORGANISER":
      return {
        ...PLAIN,
        exists: !!(await prisma.organiser.findUnique({ where, select })),
      };
    case "CHURCH":
      return {
        ...PLAIN,
        exists: !!(await prisma.church.findUnique({ where, select })),
      };
    case "USER":
      return {
        ...PLAIN,
        exists: !!(await prisma.user.findUnique({ where, select })),
      };
  }
}

export interface ReportDetail extends Current {
  target: ReportTarget;
  // As the newest report has it.
  snapshot: ReportSnapshot;
  reports: Array<{
    id: string;
    reporterName: string | null;
    reason: ReportReason;
    note: string | null;
    status: ReportStatus;
    createdAt: Date;
    resolvedByName: string | null;
    resolvedAt: Date | null;
    // The target as this report has it, when that differs from `snapshot`.
    saw: ReportSnapshot | null;
  }>;
}

const ifDifferent = (saw: ReportSnapshot, newest: ReportSnapshot) =>
  saw.name === newest.name &&
  saw.text === newest.text &&
  saw.photoUrl === newest.photoUrl
    ? null
    : saw;

export async function getReportDetail(
  ability: AppAbility,
  target: ReportTarget
): Promise<ReportDetail | null> {
  if (!isPlatformAdmin(ability)) return null;

  const [reports, current] = await Promise.all([
    prisma.report.findMany({
      where: { targetType: target.type, targetId: target.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        reason: true,
        note: true,
        status: true,
        snapshot: true,
        createdAt: true,
        resolvedAt: true,
        reporter: { select: { name: true } },
        resolvedBy: { select: { name: true } },
      },
    }),
    currentOf(target),
  ]);
  const [latest] = reports;
  if (!latest) return null;
  const newest = latest.snapshot as unknown as ReportSnapshot;

  return {
    target,
    snapshot: newest,
    ...current,
    reports: reports.map(({ snapshot, reporter, resolvedBy, ...r }) => ({
      ...r,
      reporterName: reporter?.name ?? null,
      resolvedByName: resolvedBy?.name ?? null,
      saw: ifDifferent(snapshot as unknown as ReportSnapshot, newest),
    })),
  };
}
