"use client";

import { Church } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ChurchCard } from "./church-card";
import { NearChurches } from "./near-churches";
import { FollowButton } from "./follow-button";

interface ChurchListItem {
  id: string;
  name: string;
  photoUrl: string | null;
  address: { suburb: string | null; city: string } | null;
}

interface ChurchListTabsProps {
  churches: ChurchListItem[];
  followedIds: string[];
  isAuthenticated: boolean;
}

export function ChurchListTabs({
  churches,
  followedIds,
  isAuthenticated,
}: ChurchListTabsProps) {
  const followed = new Set(followedIds);

  const renderCard = (
    church: ChurchListItem,
    priority: boolean,
    distance?: number
  ) => (
    <ChurchCard
      key={church.id}
      church={church}
      priority={priority}
      distance={distance}
      followButton={
        <FollowButton
          size="sm"
          churchId={church.id}
          isFollowing={followed.has(church.id)}
          isAuthenticated={isAuthenticated}
          loginUrl={`/login?callbackUrl=/churches&intent=follow&label=${encodeURIComponent(church.name)}`}
        />
      }
    />
  );

  function renderList(list: ChurchListItem[], emptyMessage: string) {
    if (list.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Church />
            </EmptyMedia>
            <EmptyTitle>{emptyMessage}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {list.map((church, index) => renderCard(church, index === 0))}
      </div>
    );
  }

  return (
    <Tabs defaultValue="all" className="gap-5">
      <TabsBar className="-mx-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          {isAuthenticated && (
            <TabsTrigger value="following">Following</TabsTrigger>
          )}
          <TabsTrigger value="near">Near me</TabsTrigger>
        </TabsList>
      </TabsBar>
      <TabsContent value="all">
        {renderList(churches, "No churches yet")}
      </TabsContent>
      {isAuthenticated && (
        <TabsContent value="following">
          {renderList(
            churches.filter((church) => followed.has(church.id)),
            "You're not following any churches yet"
          )}
        </TabsContent>
      )}
      <TabsContent value="near">
        <NearChurches churches={churches} renderCard={renderCard} />
      </TabsContent>
    </Tabs>
  );
}
