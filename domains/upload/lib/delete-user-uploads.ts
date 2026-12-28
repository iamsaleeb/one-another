import { list } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { deleteUploads } from "./delete-uploads";
import {
  canonicalUploadUrl,
  uploadPathname,
  type UploadVariant,
} from "./paths";

const VARIANTS: UploadVariant[] = ["profile", "cover", "response"];

// Removes the blobs a deleted user uploaded. Covers still shown on an Event,
// Series, Organiser or Church stay, because those outlive the account, and so
// do photos that Reports hold. Call it after the
// user row is gone, so their registration answers no longer point at blobs.
export async function deleteUserUploads(userId: string): Promise<void> {
  const urls: string[] = [];
  for (const variant of VARIANTS) {
    let cursor: string | undefined;
    do {
      const page = await list({
        prefix: uploadPathname(variant, userId, ""),
        cursor,
      });
      urls.push(...page.blobs.map((b) => b.url));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  if (urls.length === 0) return;

  const where = { photoUrl: { in: urls } };
  const select = { photoUrl: true };
  const inUse = await Promise.all([
    prisma.event.findMany({ where, select }),
    prisma.series.findMany({ where, select }),
    prisma.organiser.findMany({ where, select }),
    prisma.church.findMany({ where, select }),
  ]);
  const keep = new Set(inUse.flat().map((r) => r.photoUrl));

  const doomed = urls.filter((url) => !keep.has(url));
  await deleteUploads(
    userId,
    doomed.map((url) => canonicalUploadUrl(url) ?? url)
  );
}
