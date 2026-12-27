import "server-only";

import type { ReportStatus } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import {
  removeEvent,
  restoreEvent,
  type AfterCommit,
} from "@/domains/events/lifecycle";
import { withdraw } from "@/domains/notifications/triggers";
import { isPlatformAdmin } from "@/domains/roles/lib/ability";
import {
  resolveWrite,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import { removeSeries, restoreSeries } from "@/domains/series/lifecycle";
import type { ReportTarget } from "./lib/targets";
import { lockTarget, reportedKey } from "./reports";

// What a platform admin does about a target's Reports (see GLOSSARY.md). Every
// action but restoring closes all of its open reports together, and commits
// with what it did.

interface Failure {
  error: string;
}
type Done = Record<string, never>;

const HANDLED = "These reports have already been handled.";
const NOT_REMOVABLE = "Only an event or a series can be removed.";
// Removing a long Series quiets each of its sessions.
const TRANSACTION = { timeout: 15_000 };

// Thrown to undo what was written before a refusal.
class Refused extends Error {}

// Runs one admin's change with the target held, so of two at once the second
// sees what the first did.
async function act(
  target: ReportTarget,
  opts: WriteOptions | undefined,
  change: (tx: Db, adminId: string) => Promise<Failure | AfterCommit | null>
): Promise<Failure | Done> {
  const { ability, userId } = await resolveWrite(opts);
  if (!userId || !isPlatformAdmin(ability)) return { error: "Unauthorised." };

  try {
    const afterCommit = await prisma.$transaction(async (tx) => {
      await lockTarget(tx, target);
      const result = await change(tx, userId);
      if (result && "error" in result) throw new Refused(result.error);
      return result;
    }, TRANSACTION);
    afterCommit?.();
    return {};
  } catch (err) {
    if (err instanceof Refused) return { error: err.message };
    throw err;
  }
}

async function close(
  tx: Db,
  target: ReportTarget,
  adminId: string,
  status: Exclude<ReportStatus, "OPEN">
): Promise<Failure | null> {
  const { count } = await tx.report.updateMany({
    where: { targetType: target.type, targetId: target.id, status: "OPEN" },
    data: { status, resolvedById: adminId, resolvedAt: new Date() },
  });
  if (count === 0) return { error: HANDLED };
  await withdraw(tx, { type: "CONTENT_REPORTED", key: reportedKey(target) });
  return null;
}

// Nothing is wrong with it.
export async function dismissReports(
  target: ReportTarget,
  opts?: WriteOptions
): Promise<Failure | Done> {
  return act(target, opts, (tx, adminId) =>
    close(tx, target, adminId, "DISMISSED")
  );
}

// Something was, and was put right elsewhere: an Organiser edited, a Church or
// a person spoken to.
export async function markReportsHandled(
  target: ReportTarget,
  opts?: WriteOptions
): Promise<Failure | Done> {
  return act(target, opts, (tx, adminId) =>
    close(tx, target, adminId, "HANDLED")
  );
}

// Takes it down. Those who run it are given the reason.
export async function removeReported(
  target: ReportTarget,
  reason: string,
  opts?: WriteOptions
): Promise<Failure | Done> {
  return act(target, opts, async (tx, adminId) => {
    const remove =
      target.type === "EVENT"
        ? removeEvent
        : target.type === "SERIES"
          ? removeSeries
          : null;
    if (!remove) return { error: NOT_REMOVABLE };
    return (
      (await close(tx, target, adminId, "REMOVED")) ??
      remove(tx, target.id, { reason, byId: adminId })
    );
  });
}

// Puts it back. Its reports stay closed.
export async function restoreRemoved(
  target: ReportTarget,
  opts?: WriteOptions
): Promise<Failure | Done> {
  return act(target, opts, async (tx) => {
    if (target.type === "EVENT") return restoreEvent(tx, target.id);
    if (target.type === "SERIES") return restoreSeries(tx, target.id);
    return { error: NOT_REMOVABLE };
  });
}
