"use client";

import { ListCard } from "@/components/list-card";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HelperSummaryRow, type HelperRequest } from "./helper-summary-row";

interface Props {
  pendingRequests: HelperRequest[];
  resolvedRequests: HelperRequest[];
  basePath: string;
}

export function HelpersTabs({
  pendingRequests,
  resolvedRequests,
  basePath,
}: Props) {
  const tabs = [
    {
      value: "requests",
      label: "Requests",
      requests: pendingRequests,
      count: pendingRequests.length,
      empty: "No pending requests",
      description: "People can ask to help from the menu on its page.",
    },
    {
      value: "members",
      label: "Approved",
      requests: resolvedRequests.filter((r) => r.status === "APPROVED"),
      empty: "No one approved yet",
      description: "People you approve show up here.",
    },
    {
      value: "history",
      label: "History",
      requests: resolvedRequests.filter((r) => r.status !== "APPROVED"),
      empty: "No history yet",
      description: "Requests that were denied, cancelled or revoked.",
    },
  ];

  return (
    <Tabs
      defaultValue={pendingRequests.length > 0 ? "requests" : "members"}
      className="gap-4 px-4"
    >
      <TabsList className="w-full">
        {tabs.map(({ value, label, count }) => (
          <TabsTrigger key={value} value={value}>
            {label}
            {!!count && <Badge variant="soft">{count}</Badge>}
          </TabsTrigger>
        ))}
      </TabsList>

      {tabs.map(({ value, requests, empty, description }) => (
        <TabsContent key={value} value={value}>
          {requests.length === 0 ? (
            <EmptyState title={empty} description={description} />
          ) : (
            <ListCard>
              {requests.map((request) => (
                <HelperSummaryRow
                  key={request.id}
                  href={`${basePath}/${request.id}`}
                  request={request}
                />
              ))}
            </ListCard>
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
