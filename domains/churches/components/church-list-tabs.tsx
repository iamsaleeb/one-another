"use client";

import { useState } from "react";
import { Church } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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
  const [tab, setTab] = useState("all");
  const followed = new Set(followedIds);

  function renderList(
    list: ChurchListItem[],
    emptyMessage: string,
    emptyAction?: React.ReactNode
  ) {
    if (list.length === 0) {
      return (
        <EmptyState
          icon={<Church />}
          title={emptyMessage}
          action={emptyAction}
        />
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
    <Tabs value={tab} onValueChange={setTab} className="gap-3">
      <TabsBar className="-mx-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="following">Following</TabsTrigger>
        </TabsList>
      </TabsBar>
      <TabsContent value="all">{all}</TabsContent>
      <TabsContent value="following">
        {renderList(
          churches.filter((church) => followed.has(church.id)),
          "You're not following any churches yet",
          <Button onClick={() => setTab("all")}>Browse churches</Button>
        )}
      </TabsContent>
    </Tabs>
  );
}
