import "server-only";

import { updateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import {
  organiserSubject,
  type Action,
  type AppAbility,
} from "@/domains/roles/lib/ability";
import {
  missingOrForbidden,
  resolveWrite,
  scopedTo as scopedToType,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import {
  organiserDeleted,
  type LifecycleError,
} from "@/domains/events/lifecycle";
import type {
  CreateOrganiserInput,
  OrganiserInput,
} from "./validations/organisers";

// The Organiser lifecycle (see Organiser in GLOSSARY.md and ADR 0003): every
// change to an Organiser, and what it does to the Events and Series it hosts.
// A change commits together with what it does to them; the pages it made
// stale are invalidated once it has committed.

type Done = Record<string, never>;

const NAME_TAKEN = "This Church already has an Organiser with that name.";

// Deleting hands back every Event and Series, however many.
const TRANSACTION = { timeout: 15_000 };

function scopedTo(ability: AppAbility, action: Action, id: string) {
  return scopedToType(ability, action, "Organiser", id);
}

async function findForAction(
  db: Db,
  ability: AppAbility,
  action: Action,
  id: string
): Promise<{ churchId: string } | { error: string }> {
  const organiser = await db.organiser.findFirst({
    where: scopedTo(ability, action, id),
    select: { churchId: true },
  });
  if (organiser) return organiser;
  return missingOrForbidden(
    await db.organiser.count({ where: { id } }),
    "Organiser"
  );
}

// Names are unique within a Church; the database decides, so two saves at
// once can't both win.
function nameTaken(err: unknown): LifecycleError | null {
  return err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002"
    ? { fieldErrors: { name: [NAME_TAKEN] } }
    : null;
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale {
  id: string;
  churchId: string;
  // Its name may have changed or gone, and Event lists and Series show it.
  shownElsewhere?: boolean;
  seriesIds?: string[];
}

function invalidate({ id, churchId, shownElsewhere, seriesIds = [] }: Stale) {
  const tags = new Set(["organisers", `organiser-${id}`, `church-${churchId}`]);
  if (shownElsewhere) {
    tags.add("events-list");
    tags.add("series");
  }
  seriesIds.forEach((s) => tags.add(`series-${s}`));
  tags.forEach((tag) => updateTag(tag));
}

// ---------------------------------------------------------------------------
// Transitions

function fields(input: OrganiserInput) {
  const { name, description, photoUrl } = input;
  return { name, description, photoUrl: photoUrl ?? null };
}

export async function createOrganiser(
  input: CreateOrganiserInput,
  opts?: WriteOptions
): Promise<LifecycleError | { id: string }> {
  const { ability } = await resolveWrite(opts);
  const { churchId } = input;
  if (!ability.can("create", organiserSubject({ churchId })))
    return { error: "Unauthorised." };

  try {
    const { id } = await prisma.organiser.create({
      data: { ...fields(input), churchId },
      select: { id: true },
    });
    invalidate({ id, churchId });
    return { id };
  } catch (err) {
    const taken = nameTaken(err);
    if (taken) return taken;
    throw err;
  }
}

// An Organiser stays in the Church it was created in.
export async function saveOrganiser(
  id: string,
  input: OrganiserInput,
  opts?: WriteOptions
): Promise<LifecycleError | Done> {
  const { ability } = await resolveWrite(opts);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await findForAction(tx, ability, "update", id);
      if ("error" in existing) return existing;
      await tx.organiser.update({
        where: scopedTo(ability, "update", id),
        data: fields(input),
      });
      return existing;
    });
    if ("error" in result) return result;

    invalidate({ id, churchId: result.churchId, shownElsewhere: true });
    return {};
  } catch (err) {
    const taken = nameTaken(err);
    if (taken) return taken;
    throw err;
  }
}

// Its Events and Series stay, hosted by the Church itself; its Grants and
// Access requests go with it. No Event is deleted (see ADR 0003).
export async function deleteOrganiser(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | { churchId: string }> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    const organiser = await findForAction(tx, ability, "delete", id);
    if ("error" in organiser) return organiser;

    const afterCommit = await organiserDeleted(tx, id);
    const series = await tx.series.findMany({
      where: { organiserId: id },
      select: { id: true },
    });
    await tx.series.updateMany({
      where: { organiserId: id },
      data: { organiserId: null },
    });
    // Its memberships and Access requests cascade.
    await tx.organiser.delete({ where: scopedTo(ability, "delete", id) });
    return {
      churchId: organiser.churchId,
      seriesIds: series.map((s) => s.id),
      afterCommit,
    };
  }, TRANSACTION);
  if ("error" in result) return result;

  result.afterCommit();
  invalidate({
    id,
    churchId: result.churchId,
    shownElsewhere: true,
    seriesIds: result.seriesIds,
  });
  return { churchId: result.churchId };
}
