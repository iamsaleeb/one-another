import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarDays, Church, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  getAbility,
  getChurchTargets,
  getSessionUserId,
  hasAnyGrant,
  type AppAbility,
} from "@/domains/roles";
import { countMyOrganisers } from "@/domains/organisers/dal/mine";
import { ManageLink } from "./_components/manage-link";
import {
  ManageSection,
  ManageSectionSkeleton,
} from "./_components/manage-section";

// The Manage hub: one row per screen the user may use, grouped by level of
// the role cascade (Church, then Organiser, then Events and Series). A row
// the user has nothing behind is left out.
export default async function ManagePage() {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");

  // Anyone holding a Grant at any level (Church, Organiser, Series, Event).
  if (!hasAnyGrant(ability)) redirect("/");

  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="flex flex-col gap-6 px-4 pb-6">
        <Suspense fallback={<ManageSectionSkeleton />}>
          <ChurchesSection ability={ability} />
        </Suspense>
        <Suspense fallback={<ManageSectionSkeleton />}>
          <OrganisersSection userId={userId} ability={ability} />
        </Suspense>
        <ManageSection title="Events & Series">
          <ManageLink
            href="/manage/events"
            icon={CalendarDays}
            title="My events & series"
            description="Events and Series you can edit"
          />
        </ManageSection>
      </div>
    </div>
  );
}

async function ChurchesSection({ ability }: { ability: AppAbility }) {
  const churches = await getChurchTargets("manage_members", ability);
  if (churches.length === 0) return null;
  return (
    <ManageSection title="Churches">
      <ManageLink
        href="/manage/churches"
        icon={Church}
        title="My churches"
        description="Event managers of the Churches you run"
        count={churches.length}
      />
    </ManageSection>
  );
}

async function OrganisersSection({
  userId,
  ability,
}: {
  userId: string;
  ability: AppAbility;
}) {
  const count = await countMyOrganisers(userId, ability);
  if (count === 0) return null;
  return (
    <ManageSection title="Organisers">
      <ManageLink
        href="/manage/organisers"
        icon={UsersRound}
        title="My organiser teams"
        description="Organisers you belong to or run"
        count={count}
      />
    </ManageSection>
  );
}
