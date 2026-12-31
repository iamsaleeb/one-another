"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Users } from "lucide-react";
import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number";
import { Check } from "@/components/animate-ui/icons/check";
import { toast } from "sonner";
import { FloatingBar, FloatingBarInfo } from "@/components/floating-bar";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  saveEventAction,
  unsaveEventAction,
} from "@/domains/events/actions/save";
import { offerPush } from "@/domains/notifications/lib/push-permission";
import {
  followSeriesAction,
  unfollowSeriesAction,
} from "@/domains/series/actions/series";
import { pendingDelta } from "@/hooks/use-optimistic-toggle";
import { RegistrationDrawer } from "./registration-drawer";
import { AttendeesDrawer } from "./attendees-drawer";
import type { getEventAttendees } from "@/domains/events/actions/data";
import type { EventDecisions } from "@/domains/events/lib/decisions";
import type {
  Collects,
  StoredRegistration,
} from "@/domains/events/registration/rules";

type SaveChoice = "none" | "one" | "all";

interface EventActionBarProps {
  eventId: string;
  eventTitle: string;
  requiresRegistration: boolean;
  collects: Collects;
  // The user's own, or null when they aren't an Attendee.
  registration: StoredRegistration | null;
  // Saved by the user themselves, not through registering or a Series follow.
  isSaved: boolean;
  // The Series this Event is a session of, if any, and whether the user
  // follows it (shown as "saved all sessions").
  series: { id: string; name: string } | null;
  isFollowingSeries: boolean;
  userName: string;
  profilePhone?: string | null;
  capacity?: number | null;
  spotsUsed: number;
  price?: string | null;
  decisions: Pick<
    EventDecisions,
    "mayJoin" | "mayLeave" | "maySave" | "mayUnsave" | "mayFollowSeries"
  >;
  // Over, having gone ahead: the bar says so.
  isEnded?: boolean;
  // Whoever is looking, or null for a guest.
  userId: string | null;
  attendees?: Awaited<ReturnType<typeof getEventAttendees>>;
}

export function EventActionBar({
  eventId,
  eventTitle,
  requiresRegistration,
  collects,
  registration,
  isSaved,
  series: partOf,
  isFollowingSeries,
  userName,
  profilePhone,
  capacity,
  spotsUsed,
  price,
  decisions: { mayJoin, mayLeave, maySave, mayUnsave, mayFollowSeries },
  isEnded,
  userId,
  attendees,
}: EventActionBarProps) {
  const isRegistered = registration !== null;
  // The Series whose sessions can all be saved from here. When it takes nobody
  // new, only a follower has that choice, to let go of it; to anyone else this
  // is saved like an Event of its own.
  const series = mayFollowSeries || isFollowingSeries ? partOf : null;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [attendeesDrawerOpen, setAttendeesDrawerOpen] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Registered as far as the screen shows: the registration drawer flips it
  // the moment the user registers or cancels, before the server answers.
  const [optimisticRegistered, setOptimisticRegistered] =
    useOptimistic(isRegistered);
  // A registration or cancellation is still on its way to the server.
  const registering = optimisticRegistered !== isRegistered;
  // What the user has saved: nothing, this session, or every session of the
  // Series (a Series follow). Registering counts as saving this session.
  const actual: SaveChoice = isFollowingSeries
    ? "all"
    : isSaved || optimisticRegistered
      ? "one"
      : "none";
  const [choice, setChoice] = useOptimistic(actual);
  // The user's own save alone, for an Event that can only be let go of.
  const [ownSave, setOwnSave] = useOptimistic(isSaved);

  // The login banner names what is being joined: the Series for a follow.
  function requireSignIn(intent: string, label = eventTitle): boolean {
    if (userId) return true;
    router.push(
      `/login?callbackUrl=/events/${eventId}&intent=${intent}&label=${encodeURIComponent(label)}`
    );
    return false;
  }

  function handleRegisterClick() {
    if (requireSignIn("register")) setDrawerOpen(true);
  }

  // Moves to the chosen save, keeping a user's saved row and Series follow
  // from overlapping: "all" is the follow alone, "one" a save (or the
  // registration) alone.
  function choose(next: SaveChoice) {
    if (next === choice) return;
    const label = next === "all" && series ? series.name : eventTitle;
    if (!requireSignIn("save", label)) return;
    startTransition(async () => {
      setChoice(next);
      const steps: Array<() => Promise<{ error?: string }>> = [];
      // Whether this saves anything new, rather than only removing.
      let saves = false;
      // Save before unfollowing, so this session's reminder never lapses.
      if (next === "one" && !isRegistered && !isSaved) {
        saves = true;
        steps.push(() => saveEventAction(eventId));
      }
      if (next === "all" && series && !isFollowingSeries) {
        saves = true;
        steps.push(() => followSeriesAction(series.id));
      }
      if (next !== "all" && series && isFollowingSeries)
        steps.push(() => unfollowSeriesAction(series.id));
      if (next !== "one" && isSaved)
        steps.push(() => unsaveEventAction(eventId));
      let refused = false;
      for (const step of steps) {
        const result = await step();
        if (result.error) {
          toast.error(result.error);
          refused = true;
          break;
        }
      }
      if (saves && !refused) offerPush();
      // Within the transition, so the optimistic state holds until the
      // refreshed page arrives.
      startTransition(() => router.refresh());
    });
  }

  // Drops the user's own save and nothing else: a Series they follow stays
  // followed.
  function letGo() {
    startTransition(async () => {
      setOwnSave(false);
      const result = await unsaveEventAction(eventId);
      if (result.error) toast.error(result.error);
      startTransition(() => router.refresh());
    });
  }

  // Counts an optimistic registration or cancellation as already made.
  const spotsTaken =
    spotsUsed + pendingDelta(isRegistered, optimisticRegistered);
  const spotsLeft = capacity != null ? capacity - spotsTaken : null;
  const isFull = spotsLeft != null && spotsLeft <= 0 && !optimisticRegistered;

  const formattedPrice = price
    ? new Intl.NumberFormat("en-AU", {
        style: "currency",
        currency: "AUD",
      }).format(parseFloat(price))
    : "Free";

  // Decide what to show in the info section
  const showCapacity = requiresRegistration && capacity != null;
  const infoLabel = showCapacity ? "Availability" : "Cost";
  const infoValue = !showCapacity ? (
    formattedPrice
  ) : isFull || spotsLeft === null ? (
    "Fully booked"
  ) : (
    <>
      <SlidingNumber number={spotsLeft} initiallyStable /> / {capacity} spots
    </>
  );

  const canAct = requiresRegistration ? mayJoin : maySave;
  // A cancelled Event can still be left or unsaved, but not joined or changed.
  const canOnlyLeave =
    !mayJoin && mayLeave && isRegistered && optimisticRegistered;
  const canOnlyUnsave = !maySave && mayUnsave && ownSave;
  const saveDone = choice !== "none";
  const saveLabel =
    choice === "all" ? "Saved all sessions" : saveDone ? "Saved" : "Save";

  // The save choices for a session of a Series. A registration is never
  // removed from here: that is done in the registration drawer.
  const seriesSaveItems = series && (
    <>
      <DropdownMenuRadioGroup
        value={choice}
        onValueChange={(v) => choose(v as SaveChoice)}
      >
        <DropdownMenuRadioItem value="one">This session</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="all" className="items-start">
          <span className="flex flex-col">
            All sessions
            <span className="text-muted-foreground text-xs">
              Includes new ones as they&apos;re added
            </span>
          </span>
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      {saveDone && !optimisticRegistered && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => choose("none")}
          >
            Remove from saved
          </DropdownMenuItem>
        </>
      )}
    </>
  );

  const saveButton = (
    <Button
      onClick={series ? undefined : () => choose(saveDone ? "none" : "one")}
      variant={saveDone ? "outline" : "default"}
      className={saveDone ? "gap-1.5" : ""}
      disabled={isPending}
      aria-pressed={series ? undefined : saveDone}
    >
      {saveDone && (
        <Check className="size-4" animate={isPending} completeOnStop />
      )}
      {saveLabel}
      {series && <ChevronDown className="size-4" />}
    </Button>
  );

  const registerButton = (
    <Button
      onClick={handleRegisterClick}
      variant={optimisticRegistered ? "outline" : "default"}
      className={optimisticRegistered ? "gap-1.5" : ""}
      // Held until the server answers, so a cancel cannot race the register.
      disabled={isFull || registering}
    >
      {optimisticRegistered && (
        <Check className="size-4" animate={registering} completeOnStop />
      )}
      {optimisticRegistered
        ? "Registered"
        : isFull
          ? "Fully booked"
          : "Register"}
    </Button>
  );

  // With registration, saving lives in the chevron menu beside Register.
  const registerMenu = series ? (
    seriesSaveItems
  ) : !optimisticRegistered ? (
    <DropdownMenuItem onSelect={() => choose(saveDone ? "none" : "one")}>
      {saveDone ? "Remove from saved" : "Save"}
    </DropdownMenuItem>
  ) : null;

  let action: React.ReactNode;
  if (!requiresRegistration) {
    action = series ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{saveButton}</DropdownMenuTrigger>
        <DropdownMenuContent align="end">{seriesSaveItems}</DropdownMenuContent>
      </DropdownMenu>
    ) : (
      saveButton
    );
  } else if (!registerMenu) {
    action = registerButton;
  } else {
    action = (
      <ButtonGroup>
        {registerButton}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant={optimisticRegistered ? "outline" : "default"}
              size="icon"
              aria-label={
                choice === "all"
                  ? "Save options: all sessions saved"
                  : saveDone && !optimisticRegistered
                    ? "Save options: saved"
                    : "Save options"
              }
              disabled={isPending || registering}
            >
              <ChevronDown className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">{registerMenu}</DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
    );
  }

  return (
    <>
      <FloatingBar>
        <FloatingBarInfo
          label={infoLabel}
          note={showCapacity && price && formattedPrice}
        >
          <span
            className={showCapacity && isFull ? "text-destructive" : undefined}
          >
            {infoValue}
          </span>
        </FloatingBarInfo>

        <div className="flex items-center gap-2">
          {attendees !== undefined && requiresRegistration && (
            <Button
              variant="outline"
              size="icon"
              aria-label="View attendees"
              onClick={() => setAttendeesDrawerOpen(true)}
            >
              <Users />
            </Button>
          )}

          {isEnded && (
            <Button variant="outline" disabled>
              Event ended
            </Button>
          )}

          {canAct && action}
          {canOnlyLeave && registerButton}
          {canOnlyUnsave && (
            <Button variant="outline" aria-pressed onClick={letGo}>
              <Check className="size-4" />
              Saved
            </Button>
          )}
        </div>
      </FloatingBar>

      {requiresRegistration && (
        <RegistrationDrawer
          // Joining or leaving starts the form over from what is now stored.
          // A refused registration does neither, so its answers stay.
          key={isRegistered ? "registered" : "new"}
          eventId={eventId}
          eventTitle={eventTitle}
          collects={collects}
          registration={registration}
          userName={userName}
          profilePhone={profilePhone}
          canEdit={mayJoin}
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          onOptimisticRegistered={setOptimisticRegistered}
        />
      )}

      {attendees !== undefined && requiresRegistration && (
        <AttendeesDrawer
          eventId={eventId}
          userId={userId}
          attendees={attendees}
          requiresRegistration={requiresRegistration}
          open={attendeesDrawerOpen}
          onOpenChange={setAttendeesDrawerOpen}
          questionCount={collects.questions.length}
          partialDays={collects.days}
        />
      )}
    </>
  );
}
