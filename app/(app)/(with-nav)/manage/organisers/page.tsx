import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ItemGroup, ItemMedia } from "@/components/ui/item";
import { requireSignedIn } from "@/domains/roles";
import { getMyOrganisers } from "@/domains/organisers/dal/mine";
import { getInitials } from "@/lib/utils";
import { ManageLink } from "../_components/manage-link";

export default async function ManageOrganisersPage() {
  const { userId, ability } = await requireSignedIn();

  const organisers = await getMyOrganisers(userId, ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="My Organisers" />
      <div className="px-4 pb-6">
        {organisers.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersRound />
              </EmptyMedia>
              <EmptyTitle>You don&apos;t belong to any Organiser</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup spacing="sm">
            {organisers.map((o) => (
              <ManageLink
                key={o.id}
                href={`/organisers/${o.id}`}
                media={
                  <ItemMedia>
                    <Avatar size="lg">
                      <AvatarImage src={o.photoUrl ?? ""} alt="" />
                      <AvatarFallback>{getInitials(o.name)}</AvatarFallback>
                    </Avatar>
                  </ItemMedia>
                }
                title={o.name}
                description={o.church.name}
              />
            ))}
          </ItemGroup>
        )}
      </div>
    </div>
  );
}
