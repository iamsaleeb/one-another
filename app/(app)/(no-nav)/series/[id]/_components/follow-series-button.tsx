"use client";

import { useRouter } from "next/navigation";
import { Check } from "@/components/animate-ui/icons/check";
import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number";
import { FloatingBar, FloatingBarInfo } from "@/components/floating-bar";
import { Button } from "@/components/ui/button";
import { offerPush } from "@/domains/notifications/lib/push-permission";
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
    on: async () => {
      const result = await followSeriesAction(seriesId);
      if (!result.error) offerPush();
      return result;
    },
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
    <FloatingBar>
      <FloatingBarInfo label="Saved by">
        <SlidingNumber number={displayCount} initiallyStable />
      </FloatingBarInfo>

      <Button
        onClick={handleClick}
        disabled={isPending}
        variant={optimisticFollowing ? "outline" : "default"}
      >
        {optimisticFollowing && (
          <Check className="size-4" animate={isPending} completeOnStop />
        )}
        {/* Following a Series saves every session, so it reads as saving. */}
        {optimisticFollowing ? "Saved" : "Save series"}
      </Button>
    </FloatingBar>
  );
}
