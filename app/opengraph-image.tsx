import { IMAGE_SIZE } from "@/domains/sharing/lib/image-size";
import { renderCard } from "@/domains/sharing/lib/render-card";

export const alt = "1Another";
export const size = IMAGE_SIZE;
export const contentType = "image/jpeg";

// For every page without an image of its own.
export default function Image() {
  return renderCard(null);
}
