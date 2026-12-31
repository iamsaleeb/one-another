import { notFound } from "next/navigation";
import { getEventById } from "@/domains/events/actions/data";
import { eventDecisions } from "@/domains/events/lib/decisions";
import { getAbility } from "@/domains/roles";
import { HelpersScreen } from "@/domains/access-requests/components/helpers-screen";

interface Props {
  params: Promise<{ id: string }>;
}

// Static on purpose: metadata renders before the permission check below, so
// the title must not name the Event, which may be a draft.
export const metadata = { title: "Helpers" };

export default async function EventHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const event = await getEventById(id);
  if (!event || !eventDecisions(event, ability).mayManagePeople) notFound();

  return (
    <HelpersScreen
      resourceType="EVENT"
      resourceId={id}
      resourceName={event.title}
    />
  );
}
