import "server-only";

import type { Db } from "@/lib/db";
import { isRemoved } from "@/domains/events/lib/visibility";
import {
  churchSubject,
  eventSubject,
  organiserSubject,
  seriesSubject,
} from "./ability";
import type { AccessResource } from "./roles";

// The resource as the Ability sees it, or null/undefined when there is none.
export async function subjectOf(db: Db, r: AccessResource) {
  switch (r.type) {
    case "EVENT": {
      const event = await db.event.findUnique({
        where: { id: r.id },
        select: {
          id: true,
          churchId: true,
          organiserId: true,
          seriesId: true,
          isDraft: true,
        },
      });
      return event && eventSubject(event);
    }
    case "SERIES": {
      const series = await db.series.findUnique({
        where: { id: r.id },
        select: { id: true, churchId: true, organiserId: true },
      });
      return series && seriesSubject(series);
    }
    case "CHURCH": {
      const church = await db.church.findUnique({
        where: { id: r.id },
        select: { id: true },
      });
      return church && churchSubject(church);
    }
    case "ORGANISER": {
      const organiser = await db.organiser.findUnique({
        where: { id: r.id },
        select: { id: true, churchId: true },
      });
      return organiser && organiserSubject(organiser);
    }
  }
}

export type Subject = NonNullable<Awaited<ReturnType<typeof subjectOf>>>;

// Whether it was removed (see Removed in GLOSSARY.md). Only an Event or a
// Series can be.
export async function isResourceRemoved(
  db: Db,
  { type, id }: AccessResource
): Promise<boolean> {
  if (type === "EVENT") {
    const event = await db.event.findUnique({
      where: { id },
      select: { removedAt: true, series: { select: { removedAt: true } } },
    });
    return !!event && isRemoved(event);
  }
  if (type === "SERIES") {
    const series = await db.series.findUnique({
      where: { id },
      select: { removedAt: true },
    });
    return !!series?.removedAt;
  }
  return false;
}
