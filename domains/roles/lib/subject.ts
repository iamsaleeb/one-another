import "server-only";

import type { Db } from "@/lib/db";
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
