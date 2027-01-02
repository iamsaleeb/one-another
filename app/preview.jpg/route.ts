import { renderCard } from "@/domains/sharing/lib/render-card";

// For every page without a preview image of its own.
export function GET(): Promise<Response> {
  return renderCard(null);
}
