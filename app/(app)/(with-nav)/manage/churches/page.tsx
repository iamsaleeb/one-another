import { Church } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { requireSignedIn } from "@/domains/roles";
import { getMyChurches } from "@/domains/churches/dal/mine";
import { formatLocality } from "@/lib/address";

export default async function ManageChurchesPage() {
  const { ability } = await requireSignedIn();

  const churches = await getMyChurches(ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="My Churches" />
      <div className="px-4 pb-6">
        {churches.length === 0 ? (
          <EmptyState
            icon={<Church />}
            title="You don't run any Church"
            description="Churches you're an admin of show up here."
          />
        ) : (
          <ListCard>
            {churches.map((c) => (
              <LinkRow
                key={c.id}
                href={`/churches/${c.id}`}
                avatar={{ src: c.photoUrl, name: c.name }}
                title={c.name}
                description={c.address ? formatLocality(c.address) : undefined}
              />
            ))}
          </ListCard>
        )}
      </div>
    </div>
  );
}
