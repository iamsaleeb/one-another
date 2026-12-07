import { notFound, redirect } from "next/navigation";
import { getEventById } from "@/domains/events/actions/data";
import {
  getEventQuestions,
  hasEventResponses,
} from "@/domains/events/questions/data";
import { getQuestionLibraryForUser } from "@/domains/events/questions/dal";
import {
  eventSubject,
  getAbility,
  getHostTargets,
  getSessionUserId,
} from "@/domains/roles";
import { withCurrentHost } from "@/domains/organisers";
import { getCategory, isCategoryId } from "@/domains/events/categories";
import { readDetails } from "@/domains/events/categories/details";
import { hasHappened } from "@/domains/events/lib/timing";
import { PageHeader } from "@/components/page-header";
import { EventWizard } from "@/app/(app)/(no-nav)/events/create/_components/event-wizard";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditEventPage({ params }: Props) {
  const { id } = await params;
  const [event, userId, ability] = await Promise.all([
    getEventById(id),
    getSessionUserId(),
    getAbility(),
  ]);

  if (!userId) redirect("/");
  if (!event) notFound();
  if (!ability.can("update", eventSubject(event))) notFound();
  // An Event that has happened is read-only.
  if (hasHappened(event)) redirect(`/events/${id}`);

  // A published Event stays in its Church and with its Organiser; a draft may
  // move to anywhere the user may create an Event, or stay where it is.
  const [targets, questions, libraryItems, questionsLocked] = await Promise.all(
    [
      event.isDraft ? getHostTargets("create_event", ability) : [],
      getEventQuestions(id),
      getQuestionLibraryForUser(userId),
      hasEventResponses(id),
    ]
  );
  const churches = withCurrentHost(targets, event.church, event.organiser);

  const datetimeISO = event.datetime?.toISOString() ?? "";
  // Details that can't be read are left out of the form (undefined), so its
  // saves keep the stored value rather than replacing it with defaults.
  const details =
    readDetails(event) ??
    (getCategory(event.category)?.details ? undefined : {});

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Edit Event" />
      <div className="px-4 pb-6">
        <EventWizard
          eventId={event.id}
          churches={churches}
          fixedChurch={event.isDraft ? null : event.church}
          fixedOrganiser={event.organiser}
          libraryItems={libraryItems}
          questionsLocked={questionsLocked}
          series={
            event.seriesId && event.series?.name
              ? {
                  id: event.seriesId,
                  name: event.series.name,
                  churchId: event.churchId ?? "",
                  churchName:
                    churches.find((c) => c.id === event.churchId)?.name ?? "",
                  organiser: event.organiser,
                }
              : undefined
          }
          defaultValues={{
            title: event.title,
            datetimeISO,
            endDatetimeISO: event.endDatetime?.toISOString() ?? "",
            location: event.location ?? "",
            category: isCategoryId(event.category) ? event.category : undefined,
            description: event.description,
            churchId: event.churchId ?? "",
            organiserId: event.organiserId,
            seriesId: event.seriesId ?? undefined,
            requiresRegistration: event.requiresRegistration,
            capacity: event.capacity ?? undefined,
            collectPhone: event.collectPhone,
            collectNotes: event.collectNotes,
            price: event.price ?? undefined,
            isDraft: event.isDraft,
            photoUrl: event.photoUrl ?? undefined,
            allowPartialDays: event.allowPartialDays,
            details,
            questions: questions.map((q) => ({
              ...q,
              libraryItemId: q.libraryItemId ?? undefined,
            })),
          }}
        />
      </div>
    </div>
  );
}
