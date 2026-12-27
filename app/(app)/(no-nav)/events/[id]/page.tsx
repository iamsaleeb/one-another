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
import { getAbility, getSessionUserId, eventSubject } from "@/domains/roles";
import { EventDatetime } from "@/domains/events/components/event-datetime";
import { isRemoved } from "@/domains/events/lib/visibility";
import { hasEnded, hasHappened } from "@/domains/events/lib/timing";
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
import { canOpenSeries } from "@/domains/series/lib/can-open";
import {
  getMyRequestForResource,
  getPendingRequestsForResource,
  AccessMenuTrigger,
} from "@/domains/access-requests";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) return { title: "Event Not Found" };
  if (event.isDraft || isRemoved(event)) {
    const ability = await getAbility();
    if (!ability.can("update", eventSubject(event)))
      return { title: "Event Not Found" };
  }
  const description = event.description.slice(0, 160);
  return {
    title: event.title,
    description,
    openGraph: {
      title: event.title,
      description,
      ...(event.photoUrl
        ? { images: [{ url: event.photoUrl, width: 1200, height: 630 }] }
        : {}),
    },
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

  const myFollow =
    userId && event.series
      ? await getMySeriesFollow(event.series.id, userId)
      : null;
  const happened = hasHappened(event);

  const subject = eventSubject(event);
  const canEdit = ability.can("update", subject);
  // Only a draft is deleted; a published Event is cancelled instead.
  const canDelete = event.isDraft && ability.can("delete", subject);
  const canCancel = ability.can("cancel", subject);
  const canViewAttendees = ability.can("view_attendees", subject);
  const canManagePeople = ability.can("manage_people", subject);

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("EVENT", id, userId)
      : Promise.resolve(null),
    canManagePeople
      ? getPendingRequestsForResource("EVENT", id)
      : Promise.resolve([]),
  ]);

  const questions = await getEventQuestions(id);

  // Those who run a removed Event may read it and why, and do nothing more.
  const removed = isRemoved(event);
  if ((event.isDraft || removed) && !canEdit) notFound();

  const attendees = canViewAttendees ? await getEventAttendees(id) : undefined;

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
                {/* An Event that has happened is read-only. */}
                {canEdit && !happened && (
                  <Button asChild variant="outline" size="icon">
                    <Link href={`/events/${id}/edit`} aria-label="Edit event">
                      <Pencil />
                    </Link>
                  </Button>
                )}
                {!canCancel || happened ? null : event.cancelledAt ? (
                  <UncancelEventButton eventId={id} />
                ) : (
                  <CancelEventButton eventId={id} />
                )}
                {canDelete && <DeleteEventButton eventId={id} />}
                <AccessMenuTrigger
                  resourceType="EVENT"
                  resourceId={id}
                  resourceName={event.title}
                  isAuthenticated={!!userId}
                  hasContributorAccess={canEdit || canViewAttendees}
                  myRequest={myAccessRequest ?? null}
                  pendingCount={pendingAccessRequests.length}
                  isApprover={canManagePeople}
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
              {canOpenSeries(ability, event.series) ? (
                <TextLink href={`/series/${event.series.id}`}>
                  {event.series.name}
                </TextLink>
              ) : (
                event.series.name
              )}
            </InfoField>
          )}
          {!removed &&
            canViewAttendees &&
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
          isCancelled={!!event.cancelledAt}
          isDraft={event.isDraft}
          isEnded={hasEnded(event)}
          attendees={attendees}
        />
      )}
    </div>
  );
}
