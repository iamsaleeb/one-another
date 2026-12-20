import { notFound } from "next/navigation";
import Link from "next/link";
import { Church, Pencil, Plus, Repeat } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoField } from "@/components/info-field";
import { HeroBanner } from "@/components/hero-banner";
import { EventDayList } from "@/domains/events/components/event-day-list";
import { cardFields } from "@/domains/events/lib/card-fields";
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
import { CADENCE_LABELS } from "@/lib/types/search";
import { DeleteOrganiserButton } from "./_components/delete-organiser-button";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const organiser = await getOrganiserById(id);
  return { title: organiser ? organiser.name : "Organiser Not Found" };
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
  const canManageHelpers = ability.can("manage_members", subject);
  const canCreateEvent = ability.can("create_event", subject);

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("ORGANISER", id, userId)
      : Promise.resolve(null),
    canManageHelpers
      ? getPendingRequestsForResource("ORGANISER", id)
      : Promise.resolve([]),
  ]);

  return (
    <div className="bg-background">
      <HeroBanner size="sm" photoUrl={organiser.photoUrl ?? undefined} />

      <div className="flex justify-end gap-2 px-4 pt-4">
        <AccessMenuTrigger
          resourceType="ORGANISER"
          resourceId={id}
          resourceName={organiser.name}
          isAuthenticated={!!userId}
          hasContributorAccess={canCreateEvent}
          myRequest={myAccessRequest ?? null}
          pendingCount={pendingAccessRequests.length}
          isApprover={canManageHelpers}
        />
      </div>

      <div className="flex flex-col gap-4 px-4 pt-5 pb-28">
        <Card className="gap-4 p-5">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-xl leading-snug font-bold">{organiser.name}</h1>
            <div className="flex shrink-0 items-center gap-2">
              {canEdit && (
                <Button
                  asChild
                  variant="outline"
                  size="icon"
                  className="size-9"
                >
                  <Link
                    href={`/organisers/${id}/edit`}
                    aria-label="Edit organiser"
                  >
                    <Pencil className="size-4" />
                  </Link>
                </Button>
              )}
              {canDelete && (
                <DeleteOrganiserButton
                  organiserId={id}
                  churchName={organiser.church.name}
                />
              )}
            </div>
          </div>
          <InfoField icon={Church} label="Part of">
            <Link
              href={`/churches/${organiser.church.id}`}
              className="text-primary hover:underline"
            >
              {organiser.church.name}
            </Link>
          </InfoField>
          <p className="text-foreground text-sm leading-relaxed whitespace-pre-line">
            {organiser.description}
          </p>
        </Card>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Upcoming Events</h2>
            {canCreateEvent && (
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <Link href={`/events/create?organiserId=${id}`}>
                  <Plus className="size-3.5" />
                  Create Event
                </Link>
              </Button>
            )}
          </div>
          {organiser.events.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-sm">
              No upcoming events
            </p>
          ) : (
            <EventDayList
              headingLevel="h3"
              events={organiser.events.map((event) =>
                cardFields({
                  ...event,
                  churchName: organiser.church.name,
                  organiser: { name: organiser.name },
                })
              )}
            />
          )}
        </section>

        {organiser.series.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">Series</h2>
            {organiser.series.map((s) => (
              <Link key={s.id} href={`/series/${s.id}`}>
                <Card className="py-0">
                  <CardContent className="flex items-center justify-between gap-2 p-4">
                    <div className="flex items-center gap-2">
                      <Repeat className="text-primary size-4 shrink-0" />
                      <p className="font-semibold">{s.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="soft">
                        {CADENCE_LABELS[s.cadence] ?? s.cadence}
                      </Badge>
                      <span className="text-muted-foreground text-xs">
                        {s._count.events} upcoming
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
