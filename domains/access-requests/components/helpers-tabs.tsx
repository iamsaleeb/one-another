"use client";

import type { ResourceType } from "@prisma/client";
import { ListCard } from "@/components/list-card";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Person } from "@/domains/access-requests/dal/people";
import { HelperSummaryRow, type HelperRequest } from "./helper-summary-row";
import { PersonRow } from "./person-row";

interface Props {
  resourceType: ResourceType;
  resourceId: string;
  people: Person[];
  pendingRequests: HelperRequest[];
  resolvedRequests: HelperRequest[];
  basePath: string;
  // Whoever is looking.
  userId: string | null;
}

// Who else runs it through a role above, and so is not listed.
const ALSO_RUN_BY: Record<ResourceType, string | undefined> = {
  CHURCH: undefined,
  ORGANISER: "Admins of its Church run it too.",
  SERIES: "Admins of its Church or Organiser run it too.",
  EVENT:
    "Admins of its Church or Organiser run it too, and a role on its Series counts here.",
};

export function HelpersTabs({
  resourceType,
  resourceId,
  people,
  pendingRequests,
  resolvedRequests,
  basePath,
  userId,
}: Props) {
  const alsoRunBy = ALSO_RUN_BY[resourceType];
  // An approved request shows as the person it gave a role to.
  const history = resolvedRequests.filter((r) => r.status !== "APPROVED");

  const requestRows = (requests: HelperRequest[]) =>
    requests.map((request) => (
      <HelperSummaryRow
        key={request.id}
        href={`${basePath}/${request.id}`}
        request={request}
      />
    ));

  return (
    <Tabs
      defaultValue={pendingRequests.length > 0 ? "requests" : "people"}
      className="gap-4 px-4"
    >
      <TabsList className="w-full">
        <TabsTrigger value="requests">
          Requests
          {pendingRequests.length > 0 && (
            <Badge variant="soft">{pendingRequests.length}</Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="people">People</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>

      <TabsContent value="requests">
        {pendingRequests.length === 0 ? (
          <EmptyState
            title="No pending requests"
            description="People can ask to help from the menu on its page."
          />
        ) : (
          <ListCard>{requestRows(pendingRequests)}</ListCard>
        )}
      </TabsContent>

      <TabsContent value="people">
        {people.length === 0 ? (
          <EmptyState
            title="No one has a role here yet"
            description={alsoRunBy ?? "People you approve show up here."}
          />
        ) : (
          <ListCard note={alsoRunBy}>
            {people.map((person) => (
              <PersonRow
                key={person.userId}
                person={person}
                resourceType={resourceType}
                resourceId={resourceId}
                basePath={basePath}
                isYou={person.userId === userId}
              />
            ))}
          </ListCard>
        )}
      </TabsContent>

      <TabsContent value="history">
        {history.length === 0 ? (
          <EmptyState
            title="No history yet"
            description="Requests that were denied, cancelled or revoked."
          />
        ) : (
          <ListCard>{requestRows(history)}</ListCard>
        )}
      </TabsContent>
    </Tabs>
  );
}
