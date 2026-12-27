import { redirect } from "next/navigation";
import { CalendarDays, Church, Flag, UsersRound, Wrench } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { hasAnyGrant, requireSignedIn } from "@/domains/roles";
import { getManageHub, isEmptyHub } from "@/domains/manage/hub";
import {
  countRequestsToReview,
  getRequestsToReview,
  TO_REVIEW_SHOWN,
} from "@/domains/access-requests";
import { MANAGE_ROUTES } from "@/lib/manage-routes";

// The Manage hub: one row per screen the user has something on, in the order
// of the Role cascade (see GLOSSARY: Manage hub).
export default async function ManagePage() {
  const { userId, ability } = await requireSignedIn();
  // Anyone holding a Grant at any level (Church, Organiser, Series, Event).
  if (!hasAnyGrant(ability)) redirect("/");

  const [hub, requests] = await Promise.all([
    getManageHub(userId, ability),
    getRequestsToReview(userId, ability),
  ]);
  // Only a full first page can have more behind it.
  const waiting =
    requests.length < TO_REVIEW_SHOWN
      ? requests.length
      : await countRequestsToReview(userId, ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="flex flex-col gap-6 px-4 pb-6">
        {requests.length > 0 && (
          <ListCard
            title="Needs attention"
            note={
              waiting > requests.length &&
              `${waiting - requests.length} more waiting`
            }
          >
            {requests.map((r) => (
              <LinkRow
                key={r.id}
                href={r.href}
                avatar={{ src: r.requester.image, name: r.requester.name }}
                title={r.requester.name}
                description={`Asked to help with ${r.resourceName}`}
              />
            ))}
          </ListCard>
        )}

        {isEmptyHub(hub) && requests.length === 0 && (
          <EmptyState
            icon={<Wrench />}
            title="Nothing to manage right now"
            description="The Churches and Organisers you run, and the Events and Series you have a role on, show up here."
          />
        )}

        {!isEmptyHub(hub) && (
          <ListCard title="Yours">
            {hub.churches > 0 && (
              <LinkRow
                href={MANAGE_ROUTES.churches}
                icon={<Church />}
                title="My Churches"
                description="Churches you run"
                badge={hub.churches}
              />
            )}
            {hub.organisers > 0 && (
              <LinkRow
                href={MANAGE_ROUTES.organisers}
                icon={<UsersRound />}
                title="My Organisers"
                description="Organisers you belong to or run"
                badge={hub.organisers}
              />
            )}
            {hub.eventsAndSeries > 0 && (
              <LinkRow
                href={MANAGE_ROUTES.events}
                icon={<CalendarDays />}
                title="My Events & Series"
                description="Events and Series you have a role on"
                badge={hub.eventsAndSeries}
              />
            )}
            {hub.reports !== null && (
              <LinkRow
                href={MANAGE_ROUTES.reports}
                icon={<Flag />}
                title="Reports"
                description="Content and people reported to 1Another"
                badge={hub.reports || undefined}
              />
            )}
          </ListCard>
        )}
      </div>
    </div>
  );
}
