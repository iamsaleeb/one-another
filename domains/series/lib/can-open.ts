import type { Series } from "@prisma/client";
import { seriesSubject, type AppAbility } from "@/domains/roles/lib/ability";

// Whether this user may open the Series' page. A removed one (see Removed in
// GLOSSARY.md) opens only for those who edit it.
export function canOpenSeries(
  ability: AppAbility,
  series: Pick<Series, "id" | "churchId" | "organiserId" | "removedAt">
): boolean {
  return !series.removedAt || ability.can("update", seriesSubject(series));
}
