import "server-only";
import { redirect } from "next/navigation";
import type { AppAbility } from "./ability";
import { getAbility, getSessionUserId } from "./get-ability";

// For a page only a signed-in user may open: who they are and what they may
// do, or a redirect home for a guest. What they may do on this page is still
// the page's own question for the Ability.
export async function requireSignedIn(): Promise<{
  userId: string;
  ability: AppAbility;
}> {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");
  return { userId, ability };
}
