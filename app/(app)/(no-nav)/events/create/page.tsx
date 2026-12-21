import { redirect } from "next/navigation";
import { EventWizard } from "./_components/event-wizard";
import { PageHeader } from "@/components/page-header";
import { getSeriesForEvent } from "@/domains/series/actions/data";
import { getQuestionLibraryForUser } from "@/domains/events/questions/dal";
import { addressChoice } from "@/domains/locations/lib/place";
import { eventSubject, getHostTargets, requireSignedIn } from "@/domains/roles";

interface Props {
  searchParams: Promise<{ seriesId?: string; organiserId?: string }>;
}

export default async function CreateEventPage({ searchParams }: Props) {
  const [{ userId, ability }, { seriesId, organiserId }] = await Promise.all([
    requireSignedIn(),
    searchParams,
  ]);

  const [churches, series, libraryItems] = await Promise.all([
    getHostTargets("create_event", ability),
    seriesId ? getSeriesForEvent(seriesId) : null,
    getQuestionLibraryForUser(userId),
  ]);

  // Adding a session needs authority over that Series (Church or Series
  // Grant); a standalone Event needs at least one Church to place it in.
  if (seriesId) {
    if (
      !series ||
      !ability.can(
        "create",
        eventSubject({
          churchId: series.church.id,
          organiserId: series.organiserId,
          seriesId: series.id,
        })
      )
    )
      redirect("/");
  } else if (churches.length === 0) {
    redirect("/");
  }

  // From an Organiser's page: start there, if the user may host there.
  const organiserChurch = organiserId
    ? churches.find((c) => c.organisers.some((o) => o.id === organiserId))
    : undefined;

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={series ? "Add Session" : "Create Event"} />
      <div className="px-4 pb-6">
        <EventWizard
          churches={churches}
          series={
            series
              ? {
                  id: series.id,
                  name: series.name,
                  churchId: series.church.id,
                  churchName: series.church.name,
                  churchAddress: series.church.address,
                  place: {
                    atChurch: series.atChurch,
                    address: addressChoice(series.address),
                    location: series.location ?? "",
                  },
                  organiser: series.organiser,
                }
              : undefined
          }
          libraryItems={libraryItems}
          initialHost={
            organiserChurch && organiserId
              ? { churchId: organiserChurch.id, organiserId }
              : undefined
          }
        />
      </div>
    </div>
  );
}
