"use server";

import { del } from "@vercel/blob";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import { uploadUrlOwner } from "../lib/paths";

// Users may delete only blobs they uploaded (see uploadPathname).
export async function deleteUploadedFileAction(url: string): Promise<void> {
  const userId = await getSessionUserId();
  if (!userId) return;
  if (uploadUrlOwner(url) !== userId) return;

  await del(url);
}
