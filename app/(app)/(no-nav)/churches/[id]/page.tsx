import { notFound } from "next/navigation";
import { Church, Globe, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailCard, DetailCover, DetailPage } from "@/components/detail-page";
import {
  getChurchById,
  getMyChurchFollow,
} from "@/domains/churches/actions/data";
import {
  getAbility,
  getSessionUserId,
  churchSubject,
  organiserSubject,
} from "@/domains/roles";
import {
  getMyRequestForResource,
  getPendingRequestsForResource,
  AccessMenuTrigger,
} from "@/domains/access-requests";
import { ShareButton } from "@/domains/sharing/components/share-button";
import { churchPreview, previewMetadata } from "@/domains/sharing/lib/preview";
import { ChurchTabs } from "./_components/church-tabs";
import { FollowButton } from "@/domains/churches/components/follow-button";
import { getChurchServices } from "@/domains/services/actions/data";
import { churchNow, scheduleView } from "@/domains/services/schedule";
import { formatFullAddress, formatLocality } from "@/lib/address";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const church = await getChurchById(id);
  if (!church) return { title: "Church Not Found" };
  return { title: church.name, ...previewMetadata(churchPreview(church)) };
}

export default async function ChurchDetailPage({ params }: Props) {
  const [{ id }, ability, userId] = await Promise.all([
    params,
    getAbility(),
    getSessionUserId(),
  ]);

  const [church, schedule, myFollow] = await Promise.all([
    getChurchById(id),
    getChurchServices(id),
    userId ? getMyChurchFollow(id, userId) : Promise.resolve(null),
  ]);

  if (!church || !schedule) notFound();

  const isFollowing = myFollow !== null;
  const fullAddress = church.address ? formatFullAddress(church.address) : null;

  const canManagePeople = ability.can("manage_people", churchSubject({ id }));
  const canCreateEvent = ability.can("create_event", churchSubject({ id }));
  const canCreateOrganiser = ability.can(
    "create",
    organiserSubject({ churchId: id })
  );

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("CHURCH", id, userId)
      : Promise.resolve(null),
    canManagePeople
      ? getPendingRequestsForResource("CHURCH", id)
      : Promise.resolve([]),
  ]);

  return (
    <>
      <DetailPage className="pb-3">
        <DetailCover photoUrl={church.photoUrl} icon={Church} />

        <DetailCard
          title={church.name}
          badges={
            church.address && (
              <p className="text-muted-foreground text-sm">
                {formatLocality(church.address)}
              </p>
            )
          }
          actions={
            <>
              <ShareButton title={church.name} path={`/churches/${id}`} />
              <AccessMenuTrigger
                resourceType="CHURCH"
                resourceId={id}
                resourceName={church.name}
                isAuthenticated={!!userId}
                hasContributorAccess={canCreateEvent}
                myRequest={myAccessRequest ?? null}
                pendingCount={pendingAccessRequests.length}
                isApprover={canManagePeople}
              />
            </>
          }
        >
          <div className="flex items-center gap-2">
            <div className="flex-1 *:w-full">
              <FollowButton
                churchId={church.id}
                isFollowing={isFollowing}
                isAuthenticated={!!userId}
                loginUrl={`/login?callbackUrl=/churches/${id}&intent=follow&label=${encodeURIComponent(church.name)}`}
              />
            </div>
            {church.website && (
              <Button asChild variant="outline" size="icon">
                <a
                  href={`https://${church.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Website"
                >
                  <Globe />
                </a>
              </Button>
            )}
            {fullAddress && (
              <Button asChild variant="outline" size="icon">
                <a
                  href={`https://maps.google.com?q=${encodeURIComponent(fullAddress)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Location"
                >
                  <MapPin />
                </a>
              </Button>
            )}
          </div>
          {!isFollowing && (
            <p className="text-muted-foreground text-xs">
              Follow to hear about its new events.
            </p>
          )}
        </DetailCard>
      </DetailPage>

      <ChurchTabs
        church={church}
        services={scheduleView(
          schedule.services,
          churchNow(new Date(), schedule.timezone)
        )}
        canManageServices={ability.can("update", churchSubject({ id }))}
        canCreateOrganiser={canCreateOrganiser}
        canCreateEvent={canCreateEvent}
        isFollowing={isFollowing}
        canCreateSeries={ability.can("create_series", churchSubject({ id }))}
      />
    </>
  );
}
