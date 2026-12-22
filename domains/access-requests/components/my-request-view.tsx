"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  AccessRequestStatus,
  GrantRole,
  ResourceType,
} from "@prisma/client";
import { CircleAlert } from "lucide-react";
import { CircleCheck } from "@/components/animate-ui/icons/circle-check";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import { cancelRequestAction } from "@/domains/access-requests/actions/requests";
import { RequestTimeline } from "./request-timeline";
import { RequestForm } from "./request-form";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/domains/roles/lib/roles";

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
  myRequest: MyRequest | null;
  onClose?: () => void;
}

const SHOW_FORM_STATUSES: AccessRequestStatus[] = [
  "DENIED",
  "CANCELLED",
  "REVOKED",
];

export function MyRequestView({
  resourceType,
  resourceId,
  resourceName,
  myRequest,
  onClose,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const status = myRequest?.status ?? null;
  const showForm = !status || SHOW_FORM_STATUSES.includes(status);

  function handleCancel() {
    if (!myRequest) return;
    setError(null);
    startTransition(async () => {
      const result = await cancelRequestAction({ requestId: myRequest.id });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
      onClose?.();
    });
  }

  if (showForm) {
    return (
      <RequestForm
        resourceType={resourceType}
        resourceId={resourceId}
        resourceName={resourceName}
      />
    );
  }

  // When showForm is false, myRequest is guaranteed non-null (status is APPROVED or PENDING)
  if (!myRequest) return null;

  return (
    <div className="flex flex-col gap-4">
      <RequestTimeline
        status={myRequest.status}
        createdAt={myRequest.createdAt}
        reviewedAt={myRequest.reviewedAt}
      />

      {myRequest.message && (
        <>
          <Separator />
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground mb-1 text-xs">Your message</p>
            <p className="text-sm italic">{myRequest.message}</p>
          </div>
        </>
      )}

      {status === "APPROVED" && (
        <Alert variant="success">
          <CircleCheck animate />
          <AlertTitle>
            {myRequest.grantedRole
              ? `Approved as ${ROLE_LABELS[myRequest.grantedRole]}`
              : "You now have access"}
          </AlertTitle>
          {myRequest.grantedRole && (
            <AlertDescription>
              {ROLE_DESCRIPTIONS[myRequest.grantedRole]}
            </AlertDescription>
          )}
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {status === "PENDING" && (
        <Button
          variant="outline"
          className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={handleCancel}
          disabled={isPending}
        >
          {isPending && <Spinner />}
          {isPending ? "Cancelling…" : "Cancel request"}
        </Button>
      )}
    </div>
  );
}
