import { formatDistanceToNow } from "date-fns";
import type { getAccessRequestById } from "@/domains/access-requests/dal/requests";
import { ReportPersonButton } from "@/domains/moderation/components/report-person-button";
import { ROLE_LABELS, resourceIdOf } from "@/domains/roles/lib/roles";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getInitials } from "@/lib/utils";
import { requesterName } from "@/domains/access-requests/lib/labels";
import { RequestMessage } from "./request-message";
import { RequestTimeline } from "./request-timeline";
import { RequestDetailActions } from "./request-detail-actions";

type AccessRequestDetail = NonNullable<
  Awaited<ReturnType<typeof getAccessRequestById>>
>;

// One Access request as its reviewers see it. Each resource's page checks
// the reviewer may choose its people before rendering this.
export function RequestDetail({
  request,
  backHref,
}: {
  request: AccessRequestDetail;
  // The Helpers screen, returned to once the request is dealt with.
  backHref: string;
}) {
  const { requester } = request;
  const roleLabel = request.grantedRole && ROLE_LABELS[request.grantedRole];

  return (
    <div className="pb-8">
      <PageHeader
        title="Request detail"
        description={<TextLink href={backHref}>All helpers</TextLink>}
      />

      <div className="flex flex-col gap-4 px-4">
        <Card size="padded">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 shrink-0">
              <AvatarImage src={requester.image ?? ""} alt="" />
              <AvatarFallback className="text-lg">
                {getInitials(requester.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-semibold">{requester.name ?? "Unknown"}</p>
              {roleLabel && <Badge variant="soft">{roleLabel}</Badge>}
              <span
                className="text-muted-foreground text-xs"
                suppressHydrationWarning
              >
                {formatDistanceToNow(request.createdAt, { addSuffix: true })}
              </span>
            </div>
            <ReportPersonButton
              userId={requester.id}
              name={requesterName(requester.name)}
              seenOn={{
                type: request.resourceType,
                id: resourceIdOf(request),
              }}
            />
          </div>

          {request.message && <RequestMessage message={request.message} />}
        </Card>

        <Card size="padded">
          <RequestTimeline
            status={request.status}
            createdAt={request.createdAt}
            reviewedAt={request.reviewedAt}
          />
        </Card>

        <RequestDetailActions
          requestId={request.id}
          resourceType={request.resourceType}
          status={request.status}
          backHref={backHref}
        />
      </div>
    </div>
  );
}
