import "server-only";

import { notFound } from "next/navigation";
import { churchSubject, requireSignedIn } from "@/domains/roles";
import { getChurchServices } from "./actions/data";
import { churchNow } from "./schedule";

// A Church's services and its time now, for a screen that edits them. To
// anyone who may not, the screen doesn't exist.
export async function requireManageServices(churchId: string) {
  const { ability } = await requireSignedIn();
  if (!ability.can("update", churchSubject({ id: churchId }))) notFound();
  const church = await getChurchServices(churchId);
  if (!church) notFound();
  return { ...church, now: churchNow(new Date(), church.timezone) };
}
