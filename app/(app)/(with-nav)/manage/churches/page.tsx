import { redirect } from "next/navigation";
import { Church } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getChurchesWithEventManagers } from "@/domains/churches/actions/data";
import {
  getAbility,
  getChurchTargets,
  getSessionUserId,
} from "@/domains/roles";
import { ChurchEventManagersCard } from "./_components/church-event-managers-card";

export default async function ManageChurchesPage() {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");

  // The Churches whose members the user may manage.
  const manageable = await getChurchTargets("manage_members", ability);
  const churches = await getChurchesWithEventManagers(
    manageable.map((c) => c.id)
  );

  return (
    <div className="flex flex-col">
      <PageHeader title="My churches" />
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
            <ChurchEventManagersCard key={church.id} church={church} />
          ))
        )}
      </div>
    </div>
  );
}
