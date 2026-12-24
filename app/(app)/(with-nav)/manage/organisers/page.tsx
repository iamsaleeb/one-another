import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { requireSignedIn } from "@/domains/roles";
import { getMyOrganisers } from "@/domains/organisers/dal/mine";

export default async function ManageOrganisersPage() {
  const { userId, ability } = await requireSignedIn();

  const organisers = await getMyOrganisers(userId, ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="My Organisers" />
      <div className="px-4 pb-6">
        {organisers.length === 0 ? (
          <EmptyState
            icon={<UsersRound />}
            title="You don't belong to any Organiser"
            description="Church admins can add you to one."
          />
        ) : (
          <ListCard>
            {organisers.map((o) => (
              <LinkRow
                key={o.id}
                href={`/organisers/${o.id}`}
                avatar={{ src: o.photoUrl, name: o.name }}
                title={o.name}
                description={o.church.name}
              />
            ))}
          </ListCard>
        )}
      </div>
    </div>
  );
}
