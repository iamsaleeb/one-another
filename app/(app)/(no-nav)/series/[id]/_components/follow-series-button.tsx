"use client";

import { useRouter } from "next/navigation";
import { Check } from "@/components/animate-ui/icons/check";
import { Button } from "@/components/ui/button";
import {
  followSeriesAction,
  unfollowSeriesAction,
} from "@/domains/series/actions/series";
import {
  pendingDelta,
  useOptimisticToggle,
} from "@/hooks/use-optimistic-toggle";

interface FollowSeriesButtonProps {
  seriesId: string;
  seriesName: string;
  isFollowing: boolean;
  followerCount: number;
  isAuthenticated: boolean;
}

export function FollowSeriesButton({
  seriesId,
  seriesName,
  isFollowing,
  followerCount,
  isAuthenticated,
}: FollowSeriesButtonProps) {
  const router = useRouter();
  const {
    shown: optimisticFollowing,
    isPending,
    toggle,
  } = useOptimisticToggle(isFollowing, {
    on: () => followSeriesAction(seriesId),
    off: () => unfollowSeriesAction(seriesId),
  });
  const displayCount =
    followerCount + pendingDelta(isFollowing, optimisticFollowing);

  function handleClick() {
    // Signed out, saving starts at login and comes back here.
    if (!isAuthenticated) {
      router.push(
        `/login?callbackUrl=/series/${seriesId}&intent=save&label=${encodeURIComponent(seriesName)}`
      );
      return;
    }
    toggle();
  }

  return (
    <div className="pb-safe bg-card fixed right-0 bottom-0 left-0 z-10 shadow-[0px_-2px_31px_0px_#0000001A]">
      <div className="flex items-center justify-between gap-4 px-4 py-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-muted-foreground text-xs">Saved by</p>
          <p className="text-base font-bold">{displayCount}</p>
        </div>

        <Button
          onClick={handleClick}
          disabled={isPending}
          variant={optimisticFollowing ? "outline" : "default"}
          className={optimisticFollowing ? "gap-1.5" : ""}
        >
          {optimisticFollowing && (
            <Check className="size-4" animate={isPending} completeOnStop />
          )}
          {/* Following a Series saves every session, so it reads as saving. */}
          {optimisticFollowing ? "Saved" : "Save series"}
        </Button>
      </div>
    </div>
  );
}
