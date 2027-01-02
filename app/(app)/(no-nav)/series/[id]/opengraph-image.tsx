import { getSeriesById } from "@/domains/series/actions/data";
import { seriesCard } from "@/domains/sharing/lib/card";
import { IMAGE_SIZE } from "@/domains/sharing/lib/image-size";
import { renderCard } from "@/domains/sharing/lib/render-card";

export const alt = "The series' name and host";
export const size = IMAGE_SIZE;
export const contentType = "image/jpeg";

// Shown to whoever gets the link, so it never looks at who is asking.
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return renderCard(seriesCard(await getSeriesById(id)));
}
