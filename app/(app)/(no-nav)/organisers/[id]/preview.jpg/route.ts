import { getOrganiserById } from "@/domains/organisers/actions/data";
import { organiserCard } from "@/domains/sharing/lib/card";
import { renderCard } from "@/domains/sharing/lib/render-card";

// Shown to whoever gets the link, so it never looks at who is asking.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  return renderCard(organiserCard(await getOrganiserById(id)));
}
