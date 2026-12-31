import { HostedBy } from "@/domains/organisers";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  Church,
  MapPin,
  Pencil,
  Plus,
  Repeat,
} from "lucide-react";
import {
  getSeriesById,
  getMySeriesFollow,
} from "@/domains/series/actions/data";
import {
  getAbility,
  getSessionUserId,
  newEventSubject,
  seriesSubject,
} from "@/domains/roles";
import { canOpenSeries } from "@/domains/series/lib/can-open";
import { InfoField } from "@/components/info-field";
import { DetailCard, DetailCover, DetailPage } from "@/components/detail-page";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import { RemovedNotice } from "@/domains/moderation/components/removed-notice";
import { EventCard } from "@/domains/events/components/event-card";
import { Button } from "@/components/ui/button";
import { SERIES_CANCELLED } from "@/domains/series/lib/visibility";
import { CancelSeriesButton } from "./_components/cancel-series-button";
import { UncancelSeriesButton } from "./_components/uncancel-series-button";
import { DeleteSeriesButton } from "./_components/delete-series-button";
import { FollowSeriesButton } from "./_components/follow-series-button";
import { CADENCE_LABELS } from "@/lib/types/search";
import { categoryLabel, categoryTone } from "@/domains/events/categories";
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
  const series = await getSeriesById(id);
  return {
    title:
      series && canOpenSeries(await getAbility(), series)
        ? series.name
        : "Series Not Found",
  };
}

export default async function SeriesDetailPage({ params }: Props) {
  const [{ id }, ability, userId] = await Promise.all([
    params,
    getAbility(),
    getSessionUserId(),
  ]);

  const [series, myFollow] = await Promise.all([
    getSeriesById(id),
    userId ? getMySeriesFollow(id, userId) : Promise.resolve(null),
  ]);

  if (!series || !canOpenSeries(ability, series)) notFound();

  // Those who run a removed Series may read it and why, and do nothing more.
  const removed = !!series.removedAt;
  // A cancelled one can only be brought back.
  const cancelled = !!series.cancelledAt;
  const hasSessions = series._count.events > 0;
  const canEdit = !cancelled && ability.can("update", seriesSubject(series));
  const canUncancel = cancelled && ability.can("cancel", seriesSubject(series));
  // With published sessions it is cancelled, without any it is deleted.
  const canCancel =
    !cancelled && hasSessions && ability.can("cancel", seriesSubject(series));
  const canDelete =
    !hasSessions && ability.can("delete", seriesSubject(series));
  const canAddSession =
    !removed &&
    !cancelled &&
    ability.can(
      "create",
      newEventSubject({
        churchId: series.churchId,
        organiserId: series.organiserId,
        seriesId: series.id,
      })
    );
  const canManagePeople = ability.can("manage_people", seriesSubject(series));
  // Every Series role may see who is coming: anyone with one has no need to
  // ask to help.
  const hasRole = ability.can("view_attendees", seriesSubject(series));
  const isFollowing = myFollow !== null;
  // Nobody new can save a cancelled one, but whoever has may let go of it.
  const showFollow = !removed && (!cancelled || isFollowing);

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("SERIES", series.id, userId)
      : Promise.resolve(null),
    canManagePeople
      ? getPendingRequestsForResource("SERIES", series.id)
      : Promise.resolve([]),
  ]);

  return (
    <div className={categoryTone(series.category)}>
      <DetailPage floatingBar={showFollow}>
        <DetailCover photoUrl={series.photoUrl} icon={Repeat} />

        {removed && <RemovedNotice reason={series.removalReason} />}

        {cancelled && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>{SERIES_CANCELLED}</AlertTitle>
            {series.cancellationReason && (
              <AlertDescription>{series.cancellationReason}</AlertDescription>
            )}
          </Alert>
        )}

        <DetailCard
          title={series.name}
          badges={
            <>
              <Badge variant="soft">{categoryLabel(series.category)}</Badge>
              <Badge variant="outline">
                {CADENCE_LABELS[series.cadence] ?? series.cadence}
              </Badge>
            </>
          }
          actions={
            !removed && (
              <>
                {canEdit && (
                  <Button asChild variant="outline" size="icon">
                    <Link
                      href={`/series/${series.id}/edit`}
                      aria-label="Edit series"
                    >
                      <Pencil />
                    </Link>
                  </Button>
                )}
                {canUncancel && <UncancelSeriesButton seriesId={series.id} />}
                {canCancel && <CancelSeriesButton seriesId={series.id} />}
                {canDelete && <DeleteSeriesButton seriesId={series.id} />}
                <AccessMenuTrigger
                  resourceType="SERIES"
                  resourceId={series.id}
                  resourceName={series.name}
                  isAuthenticated={!!userId}
                  hasContributorAccess={hasRole}
                  myRequest={myAccessRequest ?? null}
                  pendingCount={pendingAccessRequests.length}
                  isApprover={canManagePeople}
                  takesHelpers={!cancelled}
                />
              </>
            )
          }
        >
          <InfoField icon={MapPin} label="Location">
            {series.location}
          </InfoField>
          <InfoField icon={Church} label="Hosted by">
            <HostedBy church={series.church} organiser={series.organiser} />
          </InfoField>
        </DetailCard>

        <Card size="padded">
          <SectionHeading>About</SectionHeading>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {series.description}
          </p>
        </Card>

        {/* Upcoming sessions */}
        <section className="flex flex-col gap-3">
          <SectionHeading
            action={
              canAddSession && (
                <Button asChild size="sm" variant="outline">
                  <Link href={`/events/create?seriesId=${series.id}`}>
                    <Plus />
                    Add Session
                  </Link>
                </Button>
              )
            }
          >
            Upcoming Sessions
          </SectionHeading>
          {series.events.length === 0 ? (
            <EmptyState
              icon={<CalendarDays />}
              title={
                removed
                  ? "Sessions are hidden while this series is removed"
                  : "No upcoming sessions"
              }
            />
          ) : (
            series.events.map((event) => (
              <EventCard
                key={event.id}
                event={{
                  ...event,
                  churchName: series.church?.name ?? "",
                }}
              />
            ))
          )}
        </section>
      </DetailPage>

      {showFollow && (
        <FollowSeriesButton
          seriesId={series.id}
          seriesName={series.name}
          isFollowing={isFollowing}
          followerCount={series._count.followers}
          isAuthenticated={!!userId}
        />
      )}
    </div>
  );
}
