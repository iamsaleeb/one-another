import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { notFound, redirect } from "next/navigation";
import { getEventById } from "@/domains/events/actions/data";
import { getEventResponses } from "@/domains/events/questions/data";
import { isRemoved } from "@/domains/events/lib/visibility";
import { getAbility, eventSubject } from "@/domains/roles";
import { PageHeader } from "@/components/page-header";
import { ResponsesTable } from "./_components/responses-table";

interface Props {
  params: Promise<{ id: string }>;
}

// Static on purpose: metadata renders before the permission check below, so
// the title must not name the Event, which may be a draft.
export const metadata = { title: "Responses" };

export default async function EventResponsesPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);

  const event = await getEventById(id);
  if (!event || isRemoved(event)) notFound();

  if (!ability.can("view_attendees", eventSubject(event)))
    redirect(`/events/${id}`);

  const { questions, attendees } = await getEventResponses(id);

  return (
    <div className="flex flex-col pb-8">
      <PageHeader title="Responses" description={event.title} />

      <div className="flex flex-col gap-6 px-4">
        {questions.length === 0 ? (
          <EmptyState title="This event has no custom questions" />
        ) : (
          <Card size="padded">
            <ResponsesTable
              questions={questions}
              attendees={attendees}
              eventTitle={event.title}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
