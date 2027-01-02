import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Church,
  Pencil,
  Plus,
  Repeat,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/text-link";
import { InfoField } from "@/components/info-field";
import { DetailCard, DetailCover, DetailPage } from "@/components/detail-page";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { SectionHeading } from "@/components/section-heading";
import { EventCard } from "@/domains/events/components/event-card";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import {
  getAbility,
  getSessionUserId,
  organiserSubject,
} from "@/domains/roles";
import {
  getMyRequestForResource,
  getPendingRequestsForResource,
  AccessMenuTrigger,
} from "@/domains/access-requests";
import { ShareButton } from "@/domains/sharing/components/share-button";
import {
  organiserPreview,
  previewMetadata,
} from "@/domains/sharing/lib/preview";
import { CADENCE_LABELS } from "@/lib/types/search";
import { DeleteOrganiserButton } from "./_components/delete-organiser-button";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const organiser = await getOrganiserById(id);
  if (!organiser) return { title: "Organiser Not Found" };
  return {
    title: organiser.name,
    ...previewMetadata(organiserPreview(organiser)),
  };
}

// An Organiser's public page (see Organiser in GLOSSARY.md): who it is, its
// Church, and the Events and Series it hosts.
export default async function OrganiserPage({ params }: Props) {
  const [{ id }, ability, userId] = await Promise.all([
    params,
    getAbility(),
    getSessionUserId(),
  ]);
  const organiser = await getOrganiserById(id);
  if (!organiser) notFound();

  const subject = organiserSubject(organiser);
  const canEdit = ability.can("update", subject);
  const canDelete = ability.can("delete", subject);
  const canManagePeople = ability.can("manage_people", subject);
  const canCreateEvent = ability.can("create_event", subject);

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("ORGANISER", id, userId)
      : Promise.resolve(null),
    canManagePeople
      ? getPendingRequestsForResource("ORGANISER", id)
      : Promise.resolve([]),
  ]);

  return (
    <DetailPage>
      <DetailCover photoUrl={organiser.photoUrl} icon={UsersRound} />

      <DetailCard
        title={organiser.name}
        actions={
          <>
            {canEdit && (
              <Button asChild variant="outline" size="icon">
                <Link
                  href={`/organisers/${id}/edit`}
                  aria-label="Edit organiser"
                >
                  <Pencil />
                </Link>
              </Button>
            )}
            {canDelete && (
              <DeleteOrganiserButton
                organiserId={id}
                churchName={organiser.church.name}
              />
            )}
            <ShareButton title={organiser.name} path={`/organisers/${id}`} />
            <AccessMenuTrigger
              resourceType="ORGANISER"
              resourceId={id}
              resourceName={organiser.name}
              isAuthenticated={!!userId}
              hasContributorAccess={canCreateEvent}
              myRequest={myAccessRequest ?? null}
              pendingCount={pendingAccessRequests.length}
              isApprover={canManagePeople}
            />
          </>
        }
      >
        <InfoField icon={Church} label="Part of">
          <TextLink href={`/churches/${organiser.church.id}`}>
            {organiser.church.name}
          </TextLink>
        </InfoField>
        <p className="text-sm leading-relaxed whitespace-pre-line">
          {organiser.description}
        </p>
      </DetailCard>

      <section className="flex flex-col gap-3">
        <SectionHeading
          action={
            canCreateEvent && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/events/create?organiserId=${id}`}>
                  <Plus />
                  Create Event
                </Link>
              </Button>
            )
          }
        >
          Upcoming Events
        </SectionHeading>
        {organiser.events.length === 0 ? (
          <EmptyState icon={<CalendarDays />} title="No upcoming events" />
        ) : (
          organiser.events.map((event) => (
            <EventCard
              key={event.id}
              event={{
                ...event,
                churchName: organiser.church.name,
                organiser: { name: organiser.name },
              }}
            />
          ))
        )}
      </section>

      {organiser.series.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeading>Series</SectionHeading>
          <ListCard>
            {organiser.series.map((s) => (
              <LinkRow
                key={s.id}
                href={`/series/${s.id}`}
                icon={<Repeat />}
                title={s.name}
                description={CADENCE_LABELS[s.cadence] ?? s.cadence}
                badge={`${s._count.events} upcoming`}
              />
            ))}
          </ListCard>
        </section>
      )}
    </DetailPage>
  );
}
