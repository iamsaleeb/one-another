import { HostedBy } from "@/domains/organisers";
import { Card } from "@/components/ui/card";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  Church,
  FileEdit,
  MapPin,
  Pencil,
  Repeat,
  TableProperties,
} from "lucide-react";
import { SectionHeading } from "@/components/section-heading";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { auth } from "@/auth";
import {
  getEventById,
  getEventAttendees,
  getIsEventSaved,
} from "@/domains/events/actions/data";
import { getEventQuestions } from "@/domains/events/questions/data";
import { getMyRegistration } from "@/domains/events/registration/data";
import { whatItCollects } from "@/domains/events/registration/rules";
import { categoryLabel, categoryTone } from "@/domains/events/categories";
import { readDetails } from "@/domains/events/categories/details";
import { getCategoryUi } from "@/domains/events/categories/ui";
import { getAbility, getSessionUserId } from "@/domains/roles";
import { EventDatetime } from "@/domains/events/components/event-datetime";
import { eventDecisions } from "@/domains/events/lib/decisions";
import { isPubliclyVisible, isRemoved } from "@/domains/events/lib/visibility";
import { hasEnded } from "@/domains/events/lib/timing";
import { takesHelpers } from "@/domains/events/lib/helpers-wanted";
import { RemovedNotice } from "@/domains/moderation/components/removed-notice";
import { LiveBadge } from "@/domains/events/components/live-badge";
import { TextLink } from "@/components/text-link";
import { InfoField } from "@/components/info-field";
import { DetailCard, DetailCover, DetailPage } from "@/components/detail-page";
import { DeleteEventButton } from "./_components/delete-event-button";
import { CancelEventButton } from "./_components/cancel-event-button";
import { UncancelEventButton } from "./_components/uncancel-event-button";
import { EventActionBar } from "./_components/event-action-bar";
import { getProfileUser } from "@/domains/profile/actions/data";
import { getMySeriesFollow } from "@/domains/series/actions/data";
import { mayOpenSeries } from "@/domains/series/lib/decisions";
import {
  getMyRequestForResource,
  getPendingRequestsForResource,
  AccessMenuTrigger,
} from "@/domains/access-requests";
import { ShareButton } from "@/domains/sharing/components/share-button";
import { eventPreview, previewMetadata } from "@/domains/sharing/lib/preview";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event || !eventDecisions(event, await getAbility()).mayOpen)
    return { title: "Event Not Found" };
  const description = event.description.slice(0, 160);
  return {
    title: event.title,
    description,
    // A draft's page opens for those who run it, but is never previewed.
    ...(isPubliclyVisible(event) && previewMetadata(eventPreview(event))),
  };
}

export default async function EventDetailPage({ params }: Props) {
  const [{ id }, ability, userId, session] = await Promise.all([
    params,
    getAbility(),
    getSessionUserId(),
    auth(),
  ]);

  const [event, registration, isSaved, profile] = await Promise.all([
    getEventById(id),
    userId ? getMyRegistration(id, userId) : Promise.resolve(null),
    userId ? getIsEventSaved(id, userId) : Promise.resolve(false),
    userId ? getProfileUser(userId) : Promise.resolve(null),
  ]);

  if (!event) notFound();
  const decisions = eventDecisions(event, ability);
  if (!decisions.mayOpen) notFound();

  const myFollow =
    userId && event.series
      ? await getMySeriesFollow(event.series.id, userId)
      : null;
  const { mayViewResponses, mayManagePeople } = decisions;

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("EVENT", id, userId)
      : Promise.resolve(null),
    mayManagePeople
      ? getPendingRequestsForResource("EVENT", id)
      : Promise.resolve([]),
  ]);

  const questions = await getEventQuestions(id);

  // Those who run a removed Event may read it and why, and do nothing more.
  const removed = isRemoved(event);

  const attendees = mayViewResponses ? await getEventAttendees(id) : undefined;

  // Its Category details, and the section that shows them. Details that
  // can't be read are reported and left out.
  const details = readDetails(event);
  const DetailsSection = getCategoryUi(event.category)?.DetailsSection;

  return (
    <div className={categoryTone(event.category)}>
      <DetailPage floatingBar={!removed}>
        <DetailCover photoUrl={event.photoUrl} icon={CalendarDays} />

        {removed && (
          <RemovedNotice
            reason={
              event.removedAt
                ? event.removalReason
                : (event.series?.removalReason ?? null)
            }
          />
        )}

        {event.isDraft && (
          <Alert variant="warning">
            <FileEdit />
            <AlertTitle>This event is a draft.</AlertTitle>
            <AlertDescription>
              Only those running this Event can see this page.
            </AlertDescription>
          </Alert>
        )}

        {event.cancelledAt && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>This event has been cancelled.</AlertTitle>
            {event.cancellationReason && (
              <AlertDescription>{event.cancellationReason}</AlertDescription>
            )}
          </Alert>
        )}

        <DetailCard
          title={event.title}
          badges={
            <>
              <Badge variant="soft">{categoryLabel(event.category)}</Badge>
              {/* Only what "Live" depends on: the whole Event holds a Decimal
                  price, which can't be passed to a Client Component. */}
              <LiveBadge
                event={{
                  isDraft: event.isDraft,
                  datetime: event.datetime,
                  endDatetime: event.endDatetime,
                  cancelledAt: event.cancelledAt,
                }}
              />
            </>
          }
          actions={
            !removed && (
              <>
                {decisions.mayEdit && (
                  <Button asChild variant="outline" size="icon">
                    <Link href={`/events/${id}/edit`} aria-label="Edit event">
                      <Pencil />
                    </Link>
                  </Button>
                )}
                {decisions.mayUncancel && <UncancelEventButton eventId={id} />}
                {decisions.mayCancel && <CancelEventButton eventId={id} />}
                {decisions.mayDelete && <DeleteEventButton eventId={id} />}
                {decisions.mayShare && (
                  <ShareButton title={event.title} path={`/events/${id}`} />
                )}
                <AccessMenuTrigger
                  resourceType="EVENT"
                  resourceId={id}
                  resourceName={event.title}
                  isAuthenticated={!!userId}
                  // Everyone with a role on it may see who is coming.
                  hasContributorAccess={mayViewResponses}
                  myRequest={myAccessRequest ?? null}
                  pendingCount={pendingAccessRequests.length}
                  isApprover={mayManagePeople}
                  takesHelpers={takesHelpers(event)}
                  canReport={!event.isDraft}
                />
              </>
            )
          }
        >
          <InfoField icon={Calendar} label="Date & Time">
            <EventDatetime
              datetime={event.datetime}
              endDatetime={event.endDatetime}
            />
          </InfoField>
          <InfoField icon={MapPin} label="Location">
            {event.location ?? "TBD"}
          </InfoField>
          <InfoField icon={Church} label="Hosted by">
            <HostedBy church={event.church} organiser={event.organiser} />
          </InfoField>
          {event.series && (
            <InfoField icon={Repeat} label="Part of Series">
              {mayOpenSeries(event.series, ability) ? (
                <TextLink href={`/series/${event.series.id}`}>
                  {event.series.name}
                </TextLink>
              ) : (
                event.series.name
              )}
            </InfoField>
          )}
          {mayViewResponses &&
            event.requiresRegistration &&
            questions.length > 0 && (
              <Button asChild variant="outline">
                <Link href={`/events/${id}/responses`}>
                  <TableProperties />
                  View responses
                </Link>
              </Button>
            )}
        </DetailCard>

        <Card size="padded">
          <SectionHeading>About</SectionHeading>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {event.description}
          </p>
        </Card>

        {/* Category details */}
        {DetailsSection && details && <DetailsSection details={details} />}
      </DetailPage>

      {!removed && (
        <EventActionBar
          eventId={event.id}
          eventTitle={event.title}
          requiresRegistration={event.requiresRegistration}
          isSaved={isSaved}
          series={event.series}
          isFollowingSeries={myFollow !== null}
          userId={userId}
          userName={session?.user?.name ?? ""}
          profilePhone={profile?.phone}
          capacity={event.capacity}
          spotsUsed={event._count.attendees}
          collects={whatItCollects(event, questions)}
          registration={registration}
          price={event.price}
          decisions={{
            mayJoin: decisions.mayJoin,
            mayLeave: decisions.mayLeave,
            maySave: decisions.maySave,
            mayUnsave: decisions.mayUnsave,
            mayFollowSeries: decisions.mayFollowSeries,
          }}
          isEnded={hasEnded(event) && !event.cancelledAt}
          attendees={attendees}
        />
      )}
    </div>
  );
}
