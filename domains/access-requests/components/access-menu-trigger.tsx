"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, MoreHorizontal } from "lucide-react";
import type {
  AccessRequestStatus,
  GrantRole,
  ResourceType,
} from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { ReportDrawer } from "@/domains/moderation/components/report-drawer";
import { MyRequestDrawer } from "./my-request-drawer";

interface MyRequest {
  id: string;
  status: AccessRequestStatus;
  createdAt: Date;
  reviewedAt: Date | null;
  message: string | null;
  // The role an approval gave, if any.
  grantedRole?: GrantRole | null;
}

interface Props {
  resourceType: ResourceType;
  resourceId: string;
  resourceName: string;
  isAuthenticated: boolean;
  hasContributorAccess: boolean;
  myRequest: MyRequest | null;
  pendingCount: number;
  isApprover: boolean;
  // False when the resource no longer takes Helpers, such as an Event that
  // has happened or was cancelled.
  takesHelpers?: boolean;
  // False for a draft, which only those running it can see.
  canReport?: boolean;
}

export function AccessMenuTrigger({
  resourceType,
  resourceId,
  resourceName,
  isAuthenticated,
  hasContributorAccess,
  myRequest,
  pendingCount,
  isApprover,
  takesHelpers = true,
  canReport = true,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const basePath = `/${RESOURCE_PATHS[resourceType]}/${resourceId}`;
  const status = myRequest?.status ?? null;

  const showHelpOut =
    isAuthenticated &&
    takesHelpers &&
    !hasContributorAccess &&
    (status === null ||
      status === "DENIED" ||
      status === "CANCELLED" ||
      status === "REVOKED");
  const showViewRequest = status === "PENDING";
  const showViewAccess = status === "APPROVED";

  // Such as for someone who edits a draft but may not choose its people.
  const isEmpty =
    !showHelpOut &&
    !showViewRequest &&
    !showViewAccess &&
    !isApprover &&
    !canReport;
  if (isEmpty) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="More options">
            <MoreHorizontal className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {showHelpOut && (
            <DropdownMenuItem onSelect={() => setDrawerOpen(true)}>
              Help out
            </DropdownMenuItem>
          )}
          {showViewRequest && (
            <DropdownMenuItem onSelect={() => setDrawerOpen(true)}>
              View my request
            </DropdownMenuItem>
          )}
          {showViewAccess && (
            <DropdownMenuItem onSelect={() => setDrawerOpen(true)}>
              View my access
            </DropdownMenuItem>
          )}
          {isApprover && (
            <DropdownMenuItem asChild>
              <Link
                href={`${basePath}/helpers`}
                className="flex w-full items-center justify-between"
              >
                Manage helpers
                {pendingCount > 0 && (
                  <Badge variant="secondary" className="ml-auto text-xs">
                    {pendingCount}
                  </Badge>
                )}
              </Link>
            </DropdownMenuItem>
          )}
          {canReport &&
            (isAuthenticated ? (
              <DropdownMenuItem onSelect={() => setReportOpen(true)}>
                <Flag />
                Report
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild>
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(basePath)}`}
                >
                  <Flag />
                  Report
                </Link>
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {(showHelpOut || showViewRequest || showViewAccess) && (
        <MyRequestDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          resourceType={resourceType}
          resourceId={resourceId}
          resourceName={resourceName}
          myRequest={myRequest}
        />
      )}

      {canReport && isAuthenticated && (
        <ReportDrawer
          open={reportOpen}
          onOpenChange={setReportOpen}
          target={{ type: resourceType, id: resourceId }}
          name={resourceName}
        />
      )}
    </>
  );
}
