import "server-only";

import { del } from "@vercel/blob";
import { prisma, type Db } from "@/lib/db";

// Long enough for the Blob store to answer while the lock is held.
const TIMEOUT_MS = 15_000;

// Held for the rest of the transaction by whoever deletes one person's uploads
// or files a Report that keeps one, so neither misses the other.
export async function lockUploads(tx: Db, userId: string): Promise<void> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtext(${`uploads:${userId}`}))`;
}

// Deletes these uploads of one person, except the photos that Reports hold:
// those are evidence, whoever uploaded them and however the Report was
// decided. The addresses must be as canonicalUploadUrl writes them, which is
// how a Report keeps them.
export async function deleteUploads(
  userId: string,
  urls: string[]
): Promise<void> {
  if (urls.length === 0) return;
  await prisma.$transaction(
    async (tx) => {
      await lockUploads(tx, userId);
      const held = await tx.$queryRaw<Array<{ url: string }>>`
        SELECT DISTINCT snapshot->>'photoUrl' AS url FROM reports
        WHERE snapshot->>'photoUrl' = ANY(${urls})`;
      const kept = new Set(held.map((r) => r.url));
      const doomed = urls.filter((url) => !kept.has(url));
      if (doomed.length > 0) await del(doomed);
    },
    { timeout: TIMEOUT_MS }
  );
}
