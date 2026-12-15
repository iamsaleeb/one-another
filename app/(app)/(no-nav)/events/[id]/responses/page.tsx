import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { notFound, redirect } from "next/navigation";
import { getEventById } from "@/domains/events/actions/data";
import { getEventResponses } from "@/domains/events/questions/data";
import { getAbility, eventSubject } from "@/domains/roles";
import { PageHeader } from "@/components/page-header";
import { ResponsesTable } from "./_components/responses-table";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const event = await getEventById(id);
  return { title: event ? `Responses — ${event.title}` : "Responses" };
}

export default async function EventResponsesPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);

  const event = await getEventById(id);
  if (!event) notFound();

  if (!ability.can("view_attendees", eventSubject(event)))
    redirect(`/events/${id}`);

  const { questions, attendees } = await getEventResponses(id);

  return (
    <div className="flex flex-col pb-28">
      <PageHeader title="Responses" description={event.title} />

      <div className="flex flex-col gap-6 px-4">
        {questions.length === 0 ? (
          <Card>
            <Empty>
              <EmptyHeader>
                <EmptyDescription>
                  This event has no custom questions.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </Card>
        ) : (
          <Card size="sm">
            <CardContent>
              <ResponsesTable
                questions={questions}
                attendees={attendees}
                eventTitle={event.title}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
