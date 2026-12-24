import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { AccessRequestStatus, GrantRole } from "@prisma/client";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import { getInitials } from "@/lib/utils";

const STATUS_BADGE = {
  PENDING: { label: "Pending", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  DENIED: { label: "Denied", variant: "destructive-soft" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
  REVOKED: { label: "Revoked", variant: "secondary" },
} as const satisfies Record<
  AccessRequestStatus,
  { label: string; variant: React.ComponentProps<typeof Badge>["variant"] }
>;

export interface HelperRequest {
  id: string;
  // The role approving the request gave, if it gave one.
  grantedRole: GrantRole | null;
  message: string | null;
  createdAt: Date;
  status: AccessRequestStatus;
  requester: { name: string | null; image: string | null };
}

// One Access request in a ListCard.
export function HelperSummaryRow({
  href,
  request,
}: {
  href: string;
  request: HelperRequest;
}) {
  const { requester, grantedRole, message, createdAt, status } = request;
  const roleLabel = grantedRole ? ROLE_LABELS[grantedRole] : "Wants to help";
  const badge = STATUS_BADGE[status];

  return (
    <div role="listitem">
      <Item asChild size="sm" className="flex-nowrap">
        <Link href={href}>
          <ItemMedia>
            <Avatar size="lg">
              <AvatarImage src={requester.image ?? ""} alt="" />
              <AvatarFallback>{getInitials(requester.name)}</AvatarFallback>
            </Avatar>
          </ItemMedia>

          <ItemContent>
            <ItemTitle variant="truncate">
              {requester.name ?? "Unknown"}
            </ItemTitle>
            <ItemDescription className="line-clamp-1">
              {message ? `${roleLabel} · ${message}` : roleLabel}
            </ItemDescription>
          </ItemContent>

          <ItemActions>
            {status === "PENDING" ? (
              <span
                className="text-muted-foreground text-xs"
                suppressHydrationWarning
              >
                {formatDistanceToNow(createdAt, { addSuffix: true })}
              </span>
            ) : (
              <Badge variant={badge.variant}>{badge.label}</Badge>
            )}
            <ChevronRight className="text-muted-foreground size-4" />
          </ItemActions>
        </Link>
      </Item>
    </div>
  );
}
