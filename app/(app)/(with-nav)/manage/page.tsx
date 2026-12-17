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
import { ItemMedia } from "@/components/ui/item";
import { getAbility, getSessionUserId, hasAnyGrant } from "@/domains/roles";
import { getManageHub, isEmptyHub } from "@/domains/manage/hub";
import { MANAGE_ROUTES } from "@/lib/manage-routes";
import { ManageLink } from "./_components/manage-link";
import { ManageSection } from "./_components/manage-section";

// The Manage hub: one row per screen the user has something on, grouped by
// level of the Role cascade (see GLOSSARY: Manage hub).
export default async function ManagePage() {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");
  // Anyone holding a Grant at any level (Church, Organiser, Series, Event).
  if (!hasAnyGrant(ability)) redirect("/");

  const hub = await getManageHub(userId, ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="flex flex-col gap-6 px-4 pb-6">
        {isEmptyHub(hub) && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Wrench />
              </EmptyMedia>
              <EmptyTitle>Nothing to manage yet</EmptyTitle>
              <EmptyDescription>
                Events and Series you create show up here.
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
              title="My churches"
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
              title="My events & series"
              description="Events and Series you can edit"
              badge={hub.eventsAndSeries}
            />
          </ManageSection>
        )}
      </div>
    </div>
  );
}
