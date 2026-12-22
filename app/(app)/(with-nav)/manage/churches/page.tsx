import { Church } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Church />
              </EmptyMedia>
              <EmptyTitle>You don&apos;t run any Church</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          churches.map((church) => (
            <ChurchTeamCard key={church.id} church={church} />
          ))
        )}
      </div>
    </div>
  );
}
