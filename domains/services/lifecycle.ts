import "server-only";

import { updateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isInRange, passionWeek } from "@/lib/coptic-calendar";
import { churchSubject, type AppAbility } from "@/domains/roles/lib/ability";
import {
  resolveWrite,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import { cancellableDates, churchNow } from "./schedule";
import type { SaveResult } from "./types";
import type {
  DatedServiceInput,
  PassionWeekInput,
  WeeklyServiceInput,
} from "./validations/services";

// Every change to a Church's services (see Service in GLOSSARY.md). Only those
// who may edit the Church make them: its schedule speaks for all of it.

type Result = Promise<SaveResult>;

const UNAUTHORISED = { error: "Unauthorised." };
const NOT_FOUND = { error: "Service not found." };
const REPEAT = { error: "That service is already listed." };
const PASSED = { fieldErrors: { dates: ["Pick a day that hasn't passed."] } };
const WEEK_OVER = {
  error: "That Passion Week is over. Reload to see the next one.",
  stale: true,
};
const CHANGED = {
  error:
    "Someone else has changed this Passion Week. Reload to see it, then make your changes again.",
  stale: true,
};

class ChangedError extends Error {}

const mayEdit = (ability: AppAbility, churchId: string) =>
  ability.can("update", churchSubject({ id: churchId }));

const todayAt = (church: { timezone: string }) =>
  churchNow(new Date(), church.timezone).day;

// Runs a write, then refreshes the Church's page. The database refuses exact
// repeats, so two saves at once can't both win.
async function write(churchId: string, change: () => Promise<unknown>): Result {
  try {
    await change();
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    )
      return REPEAT;
    if (err instanceof ChangedError) return CHANGED;
    throw err;
  }
  updateTag(`church-${churchId}`);
  return {};
}

const CHURCH = { select: { timezone: true } } as const;

// The Church a new service is for, if this user may edit it.
async function editableChurch(churchId: string, opts?: WriteOptions) {
  const { ability } = await resolveWrite(opts);
  if (!mayEdit(ability, churchId)) return UNAUTHORISED;
  const church = await prisma.church.findUnique({
    where: { id: churchId },
    ...CHURCH,
  });
  return church ?? { error: "Church not found." };
}

// A saved service, if this user may edit its Church. The Church is read from
// the service, never taken from the request.
async function editableWeekly(id: string, opts?: WriteOptions) {
  const { ability } = await resolveWrite(opts);
  const service = await prisma.weeklyService.findUnique({
    where: { id },
    select: { churchId: true, day: true, church: CHURCH },
  });
  if (!service) return NOT_FOUND;
  return mayEdit(ability, service.churchId) ? service : UNAUTHORISED;
}

async function editableDated(id: string, opts?: WriteOptions) {
  const { ability } = await resolveWrite(opts);
  const service = await prisma.datedService.findUnique({
    where: { id },
    select: { churchId: true, church: CHURCH },
  });
  if (!service) return NOT_FOUND;
  return mayEdit(ability, service.churchId) ? service : UNAUTHORISED;
}

// The columns every service has.
function fields(input: Omit<WeeklyServiceInput, "day">) {
  const { name, customName, language, note, startTime, endTime } = input;
  return { name, customName, language, note, startTime, endTime };
}

// ---------------------------------------------------------------------------
// Weekly services

export async function createWeeklyService(
  churchId: string,
  input: WeeklyServiceInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  return write(churchId, () =>
    prisma.weeklyService.create({
      data: { ...fields(input), day: input.day, churchId },
    })
  );
}

export async function saveWeeklyService(
  id: string,
  input: WeeklyServiceInput,
  opts?: WriteOptions
): Result {
  const service = await editableWeekly(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.weeklyService.update({
      where: { id },
      data: {
        ...fields(input),
        day: input.day,
        // Dates of the day it was on.
        ...(input.day !== service.day && { cancellations: { deleteMany: {} } }),
      },
    })
  );
}

export async function deleteWeeklyService(
  id: string,
  opts?: WriteOptions
): Result {
  const service = await editableWeekly(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.weeklyService.deleteMany({ where: { id } })
  );
}

// Not held on one of its next dates.
export async function cancelWeeklyDate(
  id: string,
  date: string,
  opts?: WriteOptions
): Result {
  const service = await editableWeekly(id, opts);
  if ("error" in service) return service;
  if (!cancellableDates(service.day, todayAt(service.church)).includes(date))
    return { error: "Pick one of its next dates." };
  return write(service.churchId, () =>
    prisma.weeklyServiceCancellation.createMany({
      data: { weeklyServiceId: id, date },
      skipDuplicates: true,
    })
  );
}

export async function restoreWeeklyDate(
  id: string,
  date: string,
  opts?: WriteOptions
): Result {
  const service = await editableWeekly(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.weeklyServiceCancellation.deleteMany({
      where: { weeklyServiceId: id, date },
    })
  );
}

// ---------------------------------------------------------------------------
// Dated services

// One for each date, or none.
export async function createDatedServices(
  churchId: string,
  { dates, ...input }: DatedServiceInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  const today = todayAt(church);
  if (dates.some((date) => date < today)) return PASSED;
  return write(churchId, () =>
    prisma.datedService.createMany({
      data: dates.map((date) => ({ ...fields(input), date, churchId })),
    })
  );
}

// A saved service has one date.
export async function saveDatedService(
  id: string,
  { dates, ...input }: DatedServiceInput,
  opts?: WriteOptions
): Result {
  const service = await editableDated(id, opts);
  if ("error" in service) return service;
  if (dates.length !== 1) return { fieldErrors: { dates: ["Pick one date."] } };
  const [date] = dates;
  if (date < todayAt(service.church)) return PASSED;
  return write(service.churchId, () =>
    prisma.datedService.update({
      where: { id },
      data: { ...fields(input), date },
    })
  );
}

export async function deleteDatedService(
  id: string,
  opts?: WriteOptions
): Result {
  const service = await editableDated(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.datedService.deleteMany({ where: { id } })
  );
}

// The whole of the current or next Passion Week. Replaces only the services
// the form was opened with, so one added since by someone else stays. If any of
// those is gone, someone else saved the week since: adding this form's as well
// would list both.
export async function savePassionWeek(
  churchId: string,
  { from, loadedIds, services }: PassionWeekInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  const week = passionWeek(todayAt(church));
  if (from !== week.from || services.some((s) => !isInRange(week, s.date)))
    return WEEK_OVER;
  return write(churchId, () =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.datedService.deleteMany({
        where: {
          id: { in: loadedIds },
          churchId,
          date: { gte: week.from, lte: week.to },
        },
      });
      if (count < new Set(loadedIds).size) throw new ChangedError();
      await tx.datedService.createMany({
        data: services.map((service) => ({
          ...fields(service),
          date: service.date,
          churchId,
        })),
      });
    })
  );
}
