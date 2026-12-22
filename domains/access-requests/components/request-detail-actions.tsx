"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AccessRequestStatus, ResourceType } from "@prisma/client";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  reviewRequestAction,
  revokeAccessAction,
} from "@/domains/access-requests/actions/requests";
import { ApproveDialog } from "./approve-dialog";

interface Props {
  requestId: string;
  resourceType: ResourceType;
  status: AccessRequestStatus;
  backHref: string;
}

export function RequestDetailActions({
  requestId,
  resourceType,
  status,
  backHref,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function goBack() {
    router.push(backHref, { transitionTypes: ["nav-back"] });
  }

  function handleDeny() {
    setError(null);
    startTransition(async () => {
      const result = await reviewRequestAction({
        requestId,
        decision: "DENIED",
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      goBack();
    });
  }

  function handleRevoke() {
    setError(null);
    startTransition(async () => {
      const result = await revokeAccessAction({ requestId });
      if (result.error) {
        setError(result.error);
        return;
      }
      goBack();
    });
  }

  if (status === "PENDING") {
    return (
      <div className="flex flex-col gap-3">
        {error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex gap-2">
          <ApproveDialog
            requestId={requestId}
            resourceType={resourceType}
            disabled={isPending}
            onApproved={goBack}
          />

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="flex-1" disabled={isPending}>
                Deny
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Deny request?</AlertDialogTitle>
                <AlertDialogDescription>
                  The user will not be able to contribute to this resource.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeny}>Deny</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    );
  }

  if (status === "APPROVED") {
    return (
      <div className="flex flex-col gap-2">
        {error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={isPending}
            >
              {isPending && <Spinner />}
              {isPending ? "Revoking…" : "Revoke access"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Revoke access?</AlertDialogTitle>
              <AlertDialogDescription>
                This will immediately remove the user&apos;s access. This action
                cannot be undone without re-approving.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={handleRevoke}>
                Revoke
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return null;
}
