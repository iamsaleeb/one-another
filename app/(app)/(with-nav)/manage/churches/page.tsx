import { Church } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { getChurchesWithTeams } from "@/domains/churches/actions/data";
import { getChurchTargets, requireSignedIn } from "@/domains/roles";
import { ChurchTeamCard } from "./_components/church-team-card";

export default async function ManageChurchesPage() {
  const { ability } = await requireSignedIn();

  // The Churches whose members the user may manage.
  const manageable = await getChurchTargets("manage_people", ability);
  const churches = await getChurchesWithTeams(manageable.map((c) => c.id));

  return (
    <div className="flex flex-col">
      <PageHeader title="My Churches" />
      <div className="flex flex-col gap-4 px-4 pb-6">
        {churches.length === 0 ? (
          <EmptyState
            icon={<Church />}
            title="You don't run any Church"
            description="Church admins can add you to their team."
          />
        ) : (
          churches.map((church) => (
            <ChurchTeamCard key={church.id} church={church} />
          ))
        )}
      </div>
    </div>
  );
}
