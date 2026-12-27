"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { ResourceType } from "@prisma/client";
import { ChevronRight, CircleAlert, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { ReportPersonButton } from "@/domains/moderation/components/report-person-button";
import { removePersonAction } from "@/domains/access-requests/actions/requests";
import type { Person } from "@/domains/access-requests/dal/people";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import { getInitials } from "@/lib/utils";

interface Props {
  person: Person;
  resourceType: ResourceType;
  resourceId: string;
  // The Helpers screen, which the person's request sits under.
  basePath: string;
  isYou: boolean;
}

// Someone with a role, in a ListCard. A role an Access request gave leads to
// that request, where it is revoked and they can be reported; for
// anyone else both are done here. Nobody removes or reports themselves, and a
// Church Admin is not removed this way.
export function PersonRow({
  person,
  resourceType,
  resourceId,
  basePath,
  isYou,
}: Props) {
  const { userId, image, role, requestId } = person;
  const name = person.name ?? "Unknown";

  const content = (
    <>
      <ItemMedia>
        <Avatar size="lg">
          <AvatarImage src={image ?? ""} alt="" />
          <AvatarFallback>{getInitials(person.name)}</AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent>
        <ItemTitle variant="truncate">{name}</ItemTitle>
        <ItemDescription>
          {isYou ? `${ROLE_LABELS[role]} · You` : ROLE_LABELS[role]}
        </ItemDescription>
      </ItemContent>
    </>
  );

  if (requestId && !isYou)
    return (
      <div role="listitem">
        <Item asChild size="sm" className="flex-nowrap">
          <Link href={`${basePath}/${requestId}`}>
            {content}
            <ItemActions>
              <ChevronRight className="text-muted-foreground size-4" />
            </ItemActions>
          </Link>
        </Item>
      </div>
    );

  return (
    <Item role="listitem" size="sm" className="flex-nowrap">
      {content}
      {!isYou && (
        <ItemActions>
          <ReportPersonButton
            userId={userId}
            name={name}
            seenOn={{ type: resourceType, id: resourceId }}
          />
          {role !== "CHURCH_ADMIN" && (
            <RemoveButton
              name={name}
              roleLabel={ROLE_LABELS[role]}
              target={{ resourceType, resourceId, userId }}
            />
          )}
        </ItemActions>
      )}
    </Item>
  );
}

function RemoveButton({
  name,
  roleLabel,
  target,
}: {
  name: string;
  roleLabel: string;
  target: { resourceType: ResourceType; resourceId: string; userId: string };
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setError(undefined);
    setOpen(next);
  }

  function handleRemove() {
    setError(undefined);
    startTransition(async () => {
      // The refreshed list comes back with the answer, without this row.
      const result = await removePersonAction(target);
      if (result.error) setError(result.error);
      else setOpen(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button
          variant="destructive-ghost"
          size="icon"
          aria-label={`Remove ${name}`}
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They will no longer be {roleLabel} here. Any role they hold
            elsewhere stays.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={handleRemove}
          >
            {isPending && <Spinner />}
            {isPending ? "Removing…" : "Remove"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
