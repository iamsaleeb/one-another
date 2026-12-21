"use client";

import { Church } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChurchCard } from "./church-card";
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
        {list.map((church, index) => (
          <ChurchCard
            key={church.id}
            church={church}
            priority={index === 0}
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
        ))}
      </div>
    );
  }

  const all = renderList(churches, "No churches yet");
  if (!isAuthenticated) return all;

  return (
    <Tabs defaultValue="all" className="gap-5">
      <div className="bg-muted/20 sticky top-0 z-10 pt-2 backdrop-blur-sm">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="following">Following</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="all">{all}</TabsContent>
      <TabsContent value="following">
        {renderList(
          churches.filter((church) => followed.has(church.id)),
          "You're not following any churches yet"
        )}
      </TabsContent>
    </Tabs>
  );
}
