"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  saveEventAction,
  unsaveEventAction,
} from "@/domains/events/actions/save";
import {
  followSeriesAction,
  unfollowSeriesAction,
} from "@/domains/series/actions/series";
import { RegistrationDrawer } from "./registration-drawer";
import { AttendeesDrawer } from "./attendees-drawer";
import type { getEventAttendees } from "@/domains/events/actions/data";
import type { Question } from "@/domains/events/questions/validations";

interface EventActionBarProps {
  eventId: string;
  eventTitle: string;
  requiresRegistration: boolean;
  isRegistered: boolean;
  // Saved by the user themselves, not through registering or a Series follow.
  isSaved: boolean;
  // The Series this Event is a session of, if any, and whether the user
  // follows it.
  series: { id: string; name: string } | null;
  isFollowingSeries: boolean;
  userName: string;
  capacity?: number | null;
  spotsUsed: number;
  collectPhone: boolean;
  collectNotes: boolean;
  price?: string | null;
  isCancelled?: boolean;
  isDraft?: boolean;
  // Over: nobody can join it any more.
  isEnded?: boolean;
  isAuthenticated: boolean;
  attendees?: Awaited<ReturnType<typeof getEventAttendees>>;
  // The days a camp open to partial attendance can be attended; empty otherwise.
  campDays: string[];
  questions?: Question[];
  existingResponses?: Record<
    string,
    { answer: string | null; fileUrl: string | null }
  >;
  existingSelectedDays?: string[];
}

export function EventActionBar({
  eventId,
  eventTitle,
  requiresRegistration,
  isRegistered,
  isSaved,
  series,
  isFollowingSeries,
  userName,
  capacity,
  spotsUsed,
  collectPhone,
  collectNotes,
  price,
  isCancelled,
  isDraft,
  isEnded,
  isAuthenticated,
  attendees,
  campDays,
  questions,
  existingResponses,
  existingSelectedDays,
}: EventActionBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [attendeesDrawerOpen, setAttendeesDrawerOpen] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useOptimistic(isSaved);
  const [following, setFollowing] = useOptimistic(isFollowingSeries);

  // The login banner names what is being joined: the Series for a follow.
  function requireSignIn(intent: string, label = eventTitle): boolean {
    if (isAuthenticated) return true;
    router.push(
      `/login?callbackUrl=/events/${eventId}&intent=${intent}&label=${encodeURIComponent(label)}`
    );
    return false;
  }

  function handleRegisterClick() {
    if (requireSignIn("register")) setDrawerOpen(true);
  }

  function toggleSaved() {
    if (!requireSignIn("save")) return;
    const next = !saved;
    startTransition(async () => {
      setSaved(next);
      const result = next
        ? await saveEventAction(eventId)
        : await unsaveEventAction(eventId);
      if (result.error) toast.error(result.error);
      // Within the transition, so the optimistic state holds until the
      // refreshed page arrives.
      else startTransition(() => router.refresh());
    });
  }

  function toggleFollowing() {
    if (!series || !requireSignIn("follow", series.name)) return;
    const next = !following;
    startTransition(async () => {
      setFollowing(next);
      const result = next
        ? await followSeriesAction(series.id)
        : await unfollowSeriesAction(series.id);
      if (result.error) toast.error(result.error);
      else startTransition(() => router.refresh());
    });
  }

  const spotsLeft = capacity != null ? capacity - spotsUsed : null;
  const isFull = spotsLeft != null && spotsLeft <= 0 && !isRegistered;

  const formattedPrice = price
    ? new Intl.NumberFormat("en-AU", {
        style: "currency",
        currency: "AUD",
      }).format(parseFloat(price))
    : "Free";

  // Decide what to show in the info section
  const showCapacity = requiresRegistration && capacity != null;
  const infoLabel = showCapacity ? "Availability" : "Cost";
  const infoValue = showCapacity
    ? isFull
      ? "Fully booked"
      : `${spotsLeft} / ${capacity} spots`
    : formattedPrice;
  const infoValueColor =
    showCapacity && isFull ? "text-destructive" : "text-foreground";

  // Registering, or following the Series, already saves the Event, so saving
  // it on its own is only offered when neither applies.
  const savedViaFollow = following && !saved;
  const canToggleSave = !isRegistered && !following;
  const canAct = !isCancelled && !isDraft && !isEnded;
  // The main action has been taken: shown outlined with a tick.
  const done = requiresRegistration ? isRegistered : saved || savedViaFollow;

  const mainButton = requiresRegistration ? (
    <Button
      onClick={handleRegisterClick}
      variant={done ? "outline" : "default"}
      className={done ? "gap-1.5" : ""}
      disabled={isFull}
    >
      {done && <Check className="size-4" />}
      {done ? "Registered" : isFull ? "Fully booked" : "Register"}
    </Button>
  ) : (
    <Button
      onClick={toggleSaved}
      variant={done ? "outline" : "default"}
      className={done ? "gap-1.5" : ""}
      // Saved through the Series: unfollowing is how to undo it.
      disabled={isPending || savedViaFollow}
      aria-pressed={done}
    >
      {done && <Check className="size-4" />}
      {done ? "Saved" : "Save"}
    </Button>
  );

  const menuItems = [
    requiresRegistration && canToggleSave && (
      <DropdownMenuItem key="save" onSelect={toggleSaved}>
        {saved ? "Unsave" : "Save"}
      </DropdownMenuItem>
    ),
    series && (
      <DropdownMenuItem key="follow" onSelect={toggleFollowing}>
        {following ? "Unfollow series" : "Follow series"}
      </DropdownMenuItem>
    ),
  ].filter(Boolean);

  return (
    <>
      <div className="pb-safe bg-card fixed right-0 bottom-0 left-0 z-10 shadow-[0px_-2px_31px_0px_#0000001A]">
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div className="flex flex-col gap-0.5">
            <p className="text-muted-foreground text-xs">{infoLabel}</p>
            <p className={`text-base font-bold ${infoValueColor}`}>
              {infoValue}
            </p>
            {showCapacity && price && (
              <p className="text-muted-foreground text-xs">{formattedPrice}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {attendees !== undefined && requiresRegistration && (
              <Button
                variant="outline"
                size="icon"
                aria-label="View attendees"
                className="size-9 shrink-0"
                onClick={() => setAttendeesDrawerOpen(true)}
              >
                <Users className="size-4" />
              </Button>
            )}

            {!isCancelled && !isDraft && isEnded && (
              <Button variant="outline" disabled>
                Event ended
              </Button>
            )}

            {canAct &&
              (menuItems.length === 0 ? (
                mainButton
              ) : (
                <ButtonGroup>
                  {mainButton}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant={done ? "outline" : "default"}
                        size="icon"
                        aria-label="More options"
                        disabled={isPending}
                      >
                        <ChevronDown className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {menuItems}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ButtonGroup>
              ))}
          </div>
        </div>
      </div>

      {requiresRegistration && (
        <RegistrationDrawer
          eventId={eventId}
          eventTitle={eventTitle}
          isRegistered={isRegistered}
          userName={userName}
          collectPhone={collectPhone}
          collectNotes={collectNotes}
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          campDays={campDays}
          questions={questions}
          existingResponses={existingResponses}
          existingSelectedDays={existingSelectedDays}
        />
      )}

      {attendees !== undefined && requiresRegistration && (
        <AttendeesDrawer
          attendees={attendees}
          requiresRegistration={requiresRegistration}
          collectPhone={collectPhone}
          collectNotes={collectNotes}
          open={attendeesDrawerOpen}
          onOpenChange={setAttendeesDrawerOpen}
          questionCount={questions?.length ?? 0}
          campDays={campDays}
        />
      )}
    </>
  );
}
