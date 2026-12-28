"use server";

import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import { deleteUploads } from "../lib/delete-uploads";
import { canonicalUploadUrl, uploadUrlOwner } from "../lib/paths";

// Users may delete only blobs they uploaded (see uploadPathname). One that a
// Report holds stays, without a word: they aren't told of Reports.
export async function deleteUploadedFileAction(url: string): Promise<void> {
  // Checked at runtime too: a client can send anything.
  if (typeof url !== "string") return;
  const userId = await getSessionUserId();
  if (!userId) return;
  const upload = canonicalUploadUrl(url);
  if (!upload || uploadUrlOwner(upload) !== userId) return;

  await deleteUploads(userId, [upload]);
}
