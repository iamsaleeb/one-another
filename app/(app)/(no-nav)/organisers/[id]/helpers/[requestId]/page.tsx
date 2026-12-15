import { notFound } from "next/navigation";
import { BackHeader } from "@/components/back-header";
import { formatDistanceToNow } from "date-fns";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { getAbility, organiserSubject } from "@/domains/roles";
import { getAccessRequestById } from "@/domains/access-requests";
import { ROLE_LABELS } from "@/domains/access-requests/lib/labels";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { RequestTimeline } from "@/domains/access-requests/components/request-timeline";
import { RequestDetailActions } from "@/domains/access-requests/components/request-detail-actions";
import { BodyText } from "@/components/body-text";

interface Props {
  params: Promise<{ id: string; requestId: string }>;
}

// Static on purpose: metadata renders before the permission check below, and
// these routes are public, so the title must not name the requester.
export const metadata = { title: "Request detail" };

export default async function OrganiserHelperDetailPage({ params }: Props) {
  const [{ id, requestId }, ability] = await Promise.all([
    params,
    getAbility(),
  ]);

  const [organiser, request] = await Promise.all([
    getOrganiserById(id),
    getAccessRequestById(requestId),
  ]);

  if (!organiser || !request) notFound();
  if (request.organiserId !== id) notFound();

  if (!ability.can("manage_members", organiserSubject(organiser))) notFound();

  const backHref = `/organisers/${id}/helpers`;
  const initials = request.requester.name?.slice(0, 2).toUpperCase() ?? "??";
  const roleLabel = ROLE_LABELS[request.requestedRole] ?? request.requestedRole;

  return (
    <div className="bg-background min-h-dvh">
      <BackHeader backHref={backHref} backLabel="Back to helpers">
        Request detail
      </BackHeader>

      <div className="flex flex-col gap-5 px-4 pt-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-16 shrink-0">
            {request.requester.image && (
              <AvatarImage
                src={request.requester.image}
                alt={request.requester.name ?? ""}
              />
            )}
            <AvatarFallback className="text-lg">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <p className="text-base font-semibold">
              {request.requester.name ?? "Unknown"}
            </p>
            <Badge variant="secondary" className="w-fit text-xs">
              {roleLabel}
            </Badge>
            <span
              className="text-muted-foreground text-xs"
              suppressHydrationWarning
            >
              {formatDistanceToNow(request.createdAt, { addSuffix: true })}
            </span>
          </div>
        </div>

        <RequestTimeline
          status={request.status}
          createdAt={request.createdAt}
          reviewedAt={request.reviewedAt}
        />

        {request.message && (
          <>
            <Separator />
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-muted-foreground mb-1 text-xs">Message</p>
              <BodyText className="italic">{request.message}</BodyText>
            </div>
          </>
        )}

        <RequestDetailActions
          requestId={request.id}
          status={request.status}
          backHref={backHref}
        />
      </div>
    </div>
  );
}
