import { getChurchById } from "@/domains/churches/actions/data";
import { churchCard } from "@/domains/sharing/lib/card";
import { IMAGE_SIZE } from "@/domains/sharing/lib/image-size";
import { renderCard } from "@/domains/sharing/lib/render-card";

export const alt = "The church's name and suburb";
export const size = IMAGE_SIZE;
export const contentType = "image/jpeg";

// Shown to whoever gets the link, so it never looks at who is asking.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return renderCard(churchCard(await getChurchById(id)));
}
