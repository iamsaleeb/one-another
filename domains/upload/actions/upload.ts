"use server";

import { del } from "@vercel/blob";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import { uploadUrlOwner } from "../lib/paths";

// Users may delete only blobs they uploaded (see uploadPathname).
export async function deleteUploadedFileAction(url: string): Promise<void> {
  // Checked at runtime too: del() takes a list, and a client could send one
  // with other users' files after its own.
  if (typeof url !== "string") return;
  const userId = await getSessionUserId();
  if (!userId) return;
  if (uploadUrlOwner(url) !== userId) return;

  await del(url);
}
