import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { getAbility, getSessionUserId } from "@/domains/roles";
import { getMyOrganisers } from "@/domains/organisers/dal/mine";
import { getInitials } from "@/lib/utils";

export default async function ManageOrganisersPage() {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");

  const organisers = await getMyOrganisers(userId, ability);

  return (
    <div className="flex flex-col">
      <PageHeader title="My organiser teams" />
      <div className="px-4 pb-6">
        {organisers.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersRound />
              </EmptyMedia>
              <EmptyTitle>You are not part of any Organiser</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-2">
            {organisers.map((o) => (
              <div role="listitem" key={o.id}>
                <Item asChild variant="outline">
                  <Link href={`/organisers/${o.id}`}>
                    <ItemMedia>
                      <Avatar className="size-10">
                        <AvatarImage src={o.photoUrl ?? ""} alt="" />
                        <AvatarFallback>{getInitials(o.name)}</AvatarFallback>
                      </Avatar>
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemTitle className="w-full truncate">
                        {o.name}
                      </ItemTitle>
                      <ItemDescription className="truncate">
                        {o.church.name}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <ChevronRight className="text-muted-foreground size-4" />
                    </ItemActions>
                  </Link>
                </Item>
              </div>
            ))}
          </ItemGroup>
        )}
      </div>
    </div>
  );
}
