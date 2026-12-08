import "server-only";
import type { Db } from "@/lib/db";

// An Event or Series' Organiser must be part of its Owning Church (see
// Organiser in GLOSSARY.md). The database refuses it regardless; this check
// turns it into a field error.
export const NOT_THIS_CHURCH = "That Organiser isn't part of this Church.";

export async function belongsToChurch(
  db: Db,
  organiserId: string,
  churchId: string
): Promise<boolean> {
  return (
    (await db.organiser.count({ where: { id: organiserId, churchId } })) > 0
  );
}
