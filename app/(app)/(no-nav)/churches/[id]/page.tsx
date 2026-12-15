import { notFound } from "next/navigation";
import { Globe, MapPin, Bell } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { ChurchTabs } from "./_components/church-tabs";
import { FollowButton } from "@/domains/churches/components/follow-button";
import { formatFullAddress } from "@/lib/address";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const church = await getChurchById(id);
  return {
    title: church ? church.name : "Church Not Found",
  };
}

export default async function ChurchDetailPage({ params }: Props) {
  const [{ id }, ability, userId] = await Promise.all([
    params,
    getAbility(),
    getSessionUserId(),
  ]);

  const [church, myFollow] = await Promise.all([
    getChurchById(id),
    userId ? getMyChurchFollow(id, userId) : Promise.resolve(null),
  ]);

  if (!church) notFound();

  const isFollowing = myFollow !== null;
  const fullAddress = church.address ? formatFullAddress(church.address) : null;

  const canManageMembers = ability.can("manage_members", churchSubject({ id }));
  const canCreateEvent = ability.can("create_event", churchSubject({ id }));
  const canCreateOrganiser = ability.can(
    "create",
    organiserSubject({ churchId: id })
  );

  const [myAccessRequest, pendingAccessRequests] = await Promise.all([
    userId
      ? getMyRequestForResource("CHURCH", id, userId)
      : Promise.resolve(null),
    canManageMembers
      ? getPendingRequestsForResource("CHURCH", id)
      : Promise.resolve([]),
  ]);

  return (
    <div className="bg-muted/20 pb-8">
      {/* Church Info Card */}
      <div className="px-4 pt-5 pb-3">
        <Card className="bg-primary/5 overflow-hidden">
          <CardContent className="flex flex-col items-center gap-4 px-5 pt-6 pb-5">
            {/* Circular Avatar */}
            <Avatar className="ring-primary/10 size-24 ring-4">
              <AvatarFallback className="bg-primary/10 text-primary text-3xl font-bold">
                {church.name.charAt(0)}
              </AvatarFallback>
            </Avatar>

            {/* Church Name */}
            <h1 className="text-primary px-2 text-center text-xl leading-snug font-bold">
              {church.name}
            </h1>

            {/* Icon Link Buttons */}
            <div className="flex items-center gap-5">
              {church.website && (
                <Button
                  asChild
                  variant="outline"
                  size="icon"
                  className="hover:border-primary rounded-full border-2"
                >
                  <a
                    href={`https://${church.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Website"
                  >
                    <Globe className="size-5" />
                  </a>
                </Button>
              )}
              {fullAddress && (
                <Button
                  asChild
                  variant="outline"
                  size="icon"
                  className="hover:border-primary rounded-full border-2"
                >
                  <a
                    href={`https://maps.google.com?q=${encodeURIComponent(fullAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Location"
                  >
                    <MapPin className="size-5" />
                  </a>
                </Button>
              )}
            </div>

            {/* Follow Alert */}
            <Alert className="border-primary/20 bg-primary/5 text-primary">
              <Bell />
              <AlertDescription className="text-primary/80">
                Following this church will notify you about upcoming events and
                services.
              </AlertDescription>
            </Alert>

            {/* Follow Button */}
            <FollowButton
              churchId={church.id}
              isFollowing={isFollowing}
              isAuthenticated={!!userId}
              loginUrl={`/login?callbackUrl=/churches/${id}&intent=follow&label=${encodeURIComponent(church.name)}`}
            />
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end px-4 py-2">
        <AccessMenuTrigger
          resourceType="CHURCH"
          resourceId={id}
          resourceName={church.name}
          isAuthenticated={!!userId}
          hasContributorAccess={canCreateEvent}
          myRequest={myAccessRequest ?? null}
          pendingCount={pendingAccessRequests.length}
          isApprover={canManageMembers}
        />
      </div>

      {/* Tabbed content */}
      <ChurchTabs church={church} canCreateOrganiser={canCreateOrganiser} />
    </div>
  );
}
