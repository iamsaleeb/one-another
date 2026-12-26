import "server-only";

import { updateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { churchSubject, type AppAbility } from "@/domains/roles/lib/ability";
import {
  resolveWrite,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import { cancellableDates, churchNow, nextFeastDates } from "./schedule";
import type { SaveResult } from "./types";
import type {
  DatedServiceInput,
  FeastServiceInput,
  PassionWeekInput,
  WeeklyServiceInput,
} from "./validations/services";

// Every change to a Church's services (see Service in GLOSSARY.md). Only those
// who may edit the Church make them: its schedule speaks for all of it.

type Result = Promise<SaveResult>;

const UNAUTHORISED = { error: "Unauthorised." };
const NOT_FOUND = { error: "Service not found." };
const REPEAT = { error: "That service is already listed." };
const NOT_NEXT = { error: "Pick one of its next dates." };
const PASSED = { fieldErrors: { date: ["Pick a day that hasn't passed."] } };
const CHANGED = {
  error:
    "Someone else has changed this Passion Week. Reload to see it, then make your changes again.",
  stale: true,
};

class ChangedError extends Error {}

const mayEdit = (ability: AppAbility, churchId: string) =>
  ability.can("update", churchSubject({ id: churchId }));

const nowAt = (church: { timezone: string }) =>
  churchNow(new Date(), church.timezone);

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
async function ifEditable<T extends { churchId: string }>(
  find: Promise<T | null>,
  opts?: WriteOptions
) {
  const [{ ability }, service] = await Promise.all([resolveWrite(opts), find]);
  if (!service) return NOT_FOUND;
  return mayEdit(ability, service.churchId) ? service : UNAUTHORISED;
}

const editableWeekly = (id: string, opts?: WriteOptions) =>
  ifEditable(
    prisma.weeklyService.findUnique({
      where: { id },
      select: { churchId: true, day: true, church: CHURCH },
    }),
    opts
  );

const editableFeast = (id: string, opts?: WriteOptions) =>
  ifEditable(
    prisma.feastService.findUnique({
      where: { id },
      select: {
        churchId: true,
        name: true,
        startTime: true,
        endTime: true,
        church: CHURCH,
      },
    }),
    opts
  );

const editableDated = (id: string, opts?: WriteOptions) =>
  ifEditable(
    prisma.datedService.findUnique({
      where: { id },
      select: { churchId: true, church: CHURCH },
    }),
    opts
  );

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
    prisma.weeklyService.create({ data: { ...input, churchId } })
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
        ...input,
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
  if (!cancellableDates(service.day, nowAt(service.church).day).includes(date))
    return NOT_NEXT;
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
// Feasts, held each year on the dates their name gives

export async function createFeastService(
  churchId: string,
  input: FeastServiceInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  return write(churchId, () =>
    prisma.feastService.create({ data: { ...input, churchId } })
  );
}

export async function saveFeastService(
  id: string,
  input: FeastServiceInput,
  opts?: WriteOptions
): Result {
  const service = await editableFeast(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.feastService.update({
      where: { id },
      data: {
        ...input,
        // Dates of the feast it was for.
        ...(input.name !== service.name && {
          cancellations: { deleteMany: {} },
        }),
      },
    })
  );
}

export async function deleteFeastService(
  id: string,
  opts?: WriteOptions
): Result {
  const service = await editableFeast(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.feastService.deleteMany({ where: { id } })
  );
}

// Not held on one of its next dates. It is still held the year after.
export async function cancelFeastDate(
  id: string,
  date: string,
  opts?: WriteOptions
): Result {
  const service = await editableFeast(id, opts);
  if ("error" in service) return service;
  if (!nextFeastDates(service, nowAt(service.church)).includes(date))
    return NOT_NEXT;
  return write(service.churchId, () =>
    prisma.feastServiceCancellation.createMany({
      data: { feastServiceId: id, date },
      skipDuplicates: true,
    })
  );
}

export async function restoreFeastDate(
  id: string,
  date: string,
  opts?: WriteOptions
): Result {
  const service = await editableFeast(id, opts);
  if ("error" in service) return service;
  return write(service.churchId, () =>
    prisma.feastServiceCancellation.deleteMany({
      where: { feastServiceId: id, date },
    })
  );
}

// ---------------------------------------------------------------------------
// Dated services, held once

export async function createDatedService(
  churchId: string,
  input: DatedServiceInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  if (input.date < nowAt(church).day) return PASSED;
  return write(churchId, () =>
    prisma.datedService.create({ data: { ...input, churchId } })
  );
}

export async function saveDatedService(
  id: string,
  input: DatedServiceInput,
  opts?: WriteOptions
): Result {
  const service = await editableDated(id, opts);
  if ("error" in service) return service;
  if (input.date < nowAt(service.church).day) return PASSED;
  return write(service.churchId, () =>
    prisma.datedService.update({ where: { id }, data: input })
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

// ---------------------------------------------------------------------------
// Passion Week, held each year

// The whole week. Replaces only the services the form was opened with, so one
// added since by someone else stays. If any of those is gone, someone else saved
// the week since: adding this form's as well would list both.
export async function savePassionWeek(
  churchId: string,
  { loadedIds, services }: PassionWeekInput,
  opts?: WriteOptions
): Result {
  const church = await editableChurch(churchId, opts);
  if ("error" in church) return church;
  return write(churchId, () =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.passionWeekService.deleteMany({
        where: { id: { in: loadedIds }, churchId },
      });
      if (count < new Set(loadedIds).size) throw new ChangedError();
      await tx.passionWeekService.createMany({
        data: services.map((service) => ({ ...service, churchId })),
      });
    })
  );
}
