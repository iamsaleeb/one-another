import { redirect } from "next/navigation";
import { CalendarDays, Church, UsersRound, Wrench } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ItemMedia } from "@/components/ui/item";
import { hasAnyGrant, requireSignedIn } from "@/domains/roles";
import { getManageHub, isEmptyHub } from "@/domains/manage/hub";
import { getRequestsToReview } from "@/domains/access-requests/dal/to-review";
import { getInitials } from "@/lib/utils";
import { MANAGE_ROUTES } from "@/lib/manage-routes";
import { ManageLink } from "./_components/manage-link";
import { ManageSection } from "./_components/manage-section";

// The Manage hub: one row per screen the user has something on, grouped by
// level of the Role cascade (see GLOSSARY: Manage hub).
export default async function ManagePage() {
  const { userId, ability } = await requireSignedIn();
  // Anyone holding a Grant at any level (Church, Organiser, Series, Event).
  if (!hasAnyGrant(ability)) redirect("/");

  const [hub, requests] = await Promise.all([
    getManageHub(userId, ability),
    getRequestsToReview(userId, ability),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="flex flex-col gap-6 px-4 pb-6">
        {requests.length > 0 && (
          <ManageSection title="Needs attention">
            {requests.map((r) => (
              <ManageLink
                key={r.id}
                href={r.href}
                media={
                  <ItemMedia>
                    <Avatar size="lg">
                      <AvatarImage src={r.requester.image ?? ""} alt="" />
                      <AvatarFallback>
                        {getInitials(r.requester.name ?? "")}
                      </AvatarFallback>
                    </Avatar>
                  </ItemMedia>
                }
                title={r.requester.name ?? "Someone"}
                description={`Asked to help with ${r.resourceName}`}
              />
            ))}
          </ManageSection>
        )}

        {isEmptyHub(hub) && requests.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Wrench />
              </EmptyMedia>
              <EmptyTitle>Nothing to manage right now</EmptyTitle>
              <EmptyDescription>
                The Churches and Organisers you run, and the Events and Series
                you can edit, show up here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {hub.churches > 0 && (
          <ManageSection title="Churches">
            <ManageLink
              href={MANAGE_ROUTES.churches}
              media={
                <ItemMedia variant="icon">
                  <Church />
                </ItemMedia>
              }
              title="My Churches"
              description="Event managers of your Churches"
              badge={hub.churches}
            />
          </ManageSection>
        )}

        {hub.organisers > 0 && (
          <ManageSection title="Organisers">
            <ManageLink
              href={MANAGE_ROUTES.organisers}
              media={
                <ItemMedia variant="icon">
                  <UsersRound />
                </ItemMedia>
              }
              title="My Organisers"
              description="Organisers you belong to or run"
              badge={hub.organisers}
            />
          </ManageSection>
        )}

        {hub.eventsAndSeries > 0 && (
          <ManageSection title="Events & Series">
            <ManageLink
              href={MANAGE_ROUTES.events}
              media={
                <ItemMedia variant="icon">
                  <CalendarDays />
                </ItemMedia>
              }
              title="My Events & Series"
              description="Events and Series you can edit"
              badge={hub.eventsAndSeries}
            />
          </ManageSection>
        )}
      </div>
    </div>
  );
}
