"use client";

import Image from "next/image";
import { useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
import type { CreateEventInput } from "@/domains/events/validations/event";

interface StepReviewProps {
  onPublish: () => void;
  onSaveDraft: () => void;
  isPublishing: boolean;
  isSaving: boolean;
  published?: boolean;
  churches: Array<{ id: string; name: string }>;
}

export function StepReview({
  onPublish,
  onSaveDraft,
  isPublishing,
  isSaving,
  published,
  churches,
}: StepReviewProps) {
  const { control } = useFormContext<CreateEventInput>();
  const {
    title,
    description,
    tag,
    date,
    time,
    endDate,
    endTime,
    location,
    host,
    churchId,
    photoUrl,
    price,
    requiresRegistration,
    capacity,
    collectPhone,
    collectNotes,
    campAllowPartialRegistration,
    campAgenda,
  } = useWatch({ control });

  const isCamp = tag === "Camp";
  const isDisabled = isPublishing || isSaving;

  const formatDatetime = (day?: string, at?: string) => {
    if (!day) return "Not set";
    if (!at) return day;
    return `${day} at ${at}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Event
        </p>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">
            {title || <span className="text-muted-foreground">No title</span>}
          </p>
          {description ? (
            <p className="text-muted-foreground line-clamp-3 text-sm">
              {description}
            </p>
          ) : null}
          {tag ? (
            <Badge variant="secondary" className="w-fit">
              {tag}
            </Badge>
          ) : null}
        </div>
      </div>

      <Separator />

      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          When &amp; Where
        </p>
        <div className="flex flex-col gap-1">
          <p className="text-sm">Starts {formatDatetime(date, time)}</p>
          <p className="text-sm">Ends {formatDatetime(endDate, endTime)}</p>
          <p className="text-muted-foreground text-sm">
            {location || "No location"}
          </p>
          <p className="text-muted-foreground text-sm">
            Host: {host || "Not set"}
          </p>
        </div>
      </div>

      <Separator />

      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Church &amp; Photo
        </p>
        <div className="flex items-center gap-3">
          {photoUrl ? (
            <Image
              src={photoUrl}
              alt="Event cover"
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-lg object-cover"
            />
          ) : null}
          <p className="text-muted-foreground text-sm">
            {churches.find((c) => c.id === churchId)?.name ??
              (churchId ? "Unknown church" : "Not set")}
          </p>
        </div>
      </div>

      <Separator />

      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Registration
        </p>
        <div className="flex flex-col gap-1">
          <p className="text-sm">
            Price:{" "}
            <span className="text-muted-foreground">{price || "Free"}</span>
          </p>
          <p className="text-sm">
            Registration required:{" "}
            <span className="text-muted-foreground">
              {requiresRegistration ? "Yes" : "No"}
            </span>
          </p>
          {requiresRegistration && (
            <>
              <p className="text-sm">
                Capacity:{" "}
                <span className="text-muted-foreground">
                  {capacity ? String(capacity) : "Unlimited"}
                </span>
              </p>
              <p className="text-sm">
                Collect phone:{" "}
                <span className="text-muted-foreground">
                  {collectPhone ? "Yes" : "No"}
                </span>
              </p>
              <p className="text-sm">
                Collect notes:{" "}
                <span className="text-muted-foreground">
                  {collectNotes ? "Yes" : "No"}
                </span>
              </p>
            </>
          )}
        </div>
      </div>

      {isCamp && (
        <>
          <Separator />
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Camp
            </p>
            <div className="flex flex-col gap-1">
              <p className="text-sm">
                Allow partial attendance:{" "}
                <span className="text-muted-foreground">
                  {campAllowPartialRegistration ? "Yes" : "No"}
                </span>
              </p>
              <p className="text-sm">
                Agenda items:{" "}
                <span className="text-muted-foreground">
                  {campAgenda?.length ?? 0}
                </span>
              </p>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-col gap-2 pt-2">
        {published ? (
          <Button
            type="button"
            className="w-full"
            onClick={onPublish}
            disabled={isDisabled}
          >
            {isPublishing && <Spinner />}
            {isPublishing ? "Saving..." : "Save Changes"}
          </Button>
        ) : (
          // Publishing is one-way, so it is confirmed first.
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" className="w-full" disabled={isDisabled}>
                {isPublishing && <Spinner />}
                {isPublishing ? "Publishing..." : "Publish Event"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Publish this event?</AlertDialogTitle>
                <AlertDialogDescription>
                  Once published, it&apos;s visible to everyone and people can
                  {requiresRegistration ? " register for it" : " save it"}. You
                  won&apos;t be able to:
                </AlertDialogDescription>
              </AlertDialogHeader>
              <ul className="text-muted-foreground list-disc pl-5 text-sm">
                <li>turn it back into a draft</li>
                <li>delete it</li>
                <li>change its church or category</li>
              </ul>
              <p className="text-muted-foreground text-sm">
                If plans change, you can still edit the details or cancel the
                event, and attendees will be told.
              </p>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep editing</AlertDialogCancel>
                <AlertDialogAction onClick={onPublish}>
                  Publish
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {/* A published Event never goes back to draft. */}
        {!published && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onSaveDraft}
            disabled={isDisabled}
          >
            {isSaving && <Spinner />}
            {isSaving ? "Saving..." : "Save Draft"}
          </Button>
        )}
      </div>
    </div>
  );
}
