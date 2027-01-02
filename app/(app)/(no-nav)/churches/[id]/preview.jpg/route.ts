import { getChurchById } from "@/domains/churches/actions/data";
import { churchCard } from "@/domains/sharing/lib/card";
import { renderCard } from "@/domains/sharing/lib/render-card";

// Shown to whoever gets the link, so it never looks at who is asking.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  return renderCard(churchCard(await getChurchById(id)));
}
