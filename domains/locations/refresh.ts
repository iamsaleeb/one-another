import "server-only";
import { prisma } from "@/lib/db";
import { DROP_AFTER_DAYS, REFRESH_AFTER_DAYS } from "./config";
import { refreshAddress } from "./dal/addresses";
import { addressProvider } from "./provider";
import { AddressProviderError } from "./provider/types";

// Keeps stored addresses within Google's terms: coordinates may be kept for
// 30 days, so each address still in use is looked up again before then. Runs
// daily; anything it doesn't reach waits for the next run.

// A third of the daily limit, so people can always still search. Enough for
// 2,000 addresses in use (100 a day, each every 20 days).
const PER_RUN = 100;
// Inside the route's 60 seconds.
const STOP_AFTER_MS = 45_000;

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

const unused = {
  churches: { none: {} },
  events: { none: {} },
  series: { none: {} },
};

export async function refreshAddresses() {
  const startedAt = Date.now();
  const due = {
    googlePlaceId: { not: null },
    lookedUpAt: { lt: daysAgo(REFRESH_AFTER_DAYS) },
  };

  // Picked once but never saved on anything, or no longer used.
  const { count: removed } = await prisma.address.deleteMany({
    where: { ...due, ...unused },
  });

  // The terms hold whatever happens below. Those looked up again get theirs
  // back.
  const { count: dropped } = await prisma.address.updateMany({
    where: {
      googlePlaceId: { not: null },
      lookedUpAt: { lt: daysAgo(DROP_AFTER_DAYS) },
      latitude: { not: null },
    },
    data: { latitude: null, longitude: null },
  });

  let refreshed = 0;
  let gone = 0;
  let failed = 0;
  const addresses = await prisma.address.findMany({
    where: due,
    select: { id: true, googlePlaceId: true },
    orderBy: { lookedUpAt: "asc" },
    take: PER_RUN,
  });

  for (const { id, googlePlaceId } of addresses) {
    if (!googlePlaceId || Date.now() - startedAt > STOP_AFTER_MS) break;
    try {
      const found = await addressProvider().lookUp(googlePlaceId);
      if (found) {
        await refreshAddress(id, found);
        refreshed++;
      } else {
        // The place is no longer listed. Its text stays, so whoever runs
        // things there can choose it again.
        await prisma.address.update({
          where: { id },
          data: { googlePlaceId: null, latitude: null, longitude: null },
        });
        gone++;
      }
    } catch (err) {
      // One bad address doesn't hold up the others.
      console.error(`Address ${id} could not be refreshed:`, err);
      failed++;
      // The rest would fail the same way.
      if (err instanceof AddressProviderError && err.kind === "limit") break;
    }
  }

  return { refreshed, gone, failed, removed, dropped };
}
